'use server';

import { headers } from 'next/headers';
import {
  getDigitVotePhase,
  isDigit,
  normalizeParticipationCode,
  normalizeTally,
  PARTICIPATION_CODE_PATTERN,
  type DigitTallyRow,
  type DigitVotePhase,
} from '@/lib/campaigns/digit-vote';
import { rateLimit } from '@/lib/rateLimit';
import { createServiceRoleClient } from '@/lib/supabase/server';

const ENTRIES_TABLE = 'discover_thriftverse_entries';
const VOTES_TABLE = 'lucky_lakh_digit_votes';

/**
 * Codes are 6 digits, so a script could guess its way to other people's
 * votes. A real voter needs one or two tries; this caps guessing per IP.
 * (In-memory per instance - see rateLimit.ts for what that does and doesn't cover.)
 */
const VOTE_ATTEMPT_LIMIT = { limit: 8, windowMs: 10 * 60 * 1000 };

/** One message for unknown, disqualified and other-campaign codes: no oracle. */
const INVALID_CODE_ERROR =
  'No participation code matched. Check the 6-digit code from your Lucky Lakh entry and try again.';

const GENERIC_ERROR = 'Something went wrong. Please try again.';

/** The votes table/function don't exist yet - migration 066 not applied. */
const NOT_READY_ERROR =
  "Voting isn't available yet. Please try again in a little while.";

/** PostgREST / Postgres codes for "table or function does not exist". */
function isMissingSchema(error: { code?: string } | null): boolean {
  return (
    !!error &&
    ['PGRST202', 'PGRST205', '42P01', '42883'].includes(error.code ?? '')
  );
}

export interface CastDigitVoteResult {
  success: boolean;
  error?: string;
  /** Machine-readable failure, so the page can choose how to show it. */
  reason?: 'invalid_code';
}

async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return h.get('x-real-ip') ?? 'unknown';
}

/**
 * Records one vote for the missing digit. Public endpoint: every rule is
 * checked here, on the server clock, never trusted from the page.
 */
export async function castDigitVote(params: {
  participationCode: string;
  digit: number;
}): Promise<CastDigitVoteResult> {
  const phase = getDigitVotePhase();
  if (phase === 'upcoming')
    return { success: false, error: 'Voting has not opened yet.' };
  if (phase === 'closed')
    return { success: false, error: 'Voting has closed.' };

  const code = normalizeParticipationCode(params.participationCode ?? '');
  if (!PARTICIPATION_CODE_PATTERN.test(code)) {
    return { success: false, error: 'Enter your 6-digit participation code.' };
  }
  if (!isDigit(params.digit)) {
    return { success: false, error: 'Pick one digit from 0 to 9.' };
  }

  const limit = rateLimit(
    `lucky-lakh-vote:${await clientIp()}`,
    VOTE_ATTEMPT_LIMIT
  );
  if (!limit.ok) {
    return {
      success: false,
      error: `Too many attempts. Try again in ${Math.ceil(limit.retryAfter / 60)} min.`,
    };
  }

  try {
    const supabase = createServiceRoleClient();

    // Scoped to Lucky Lakh and to entries still in the running. Codes are
    // unique per campaign since app migration 073, so the lookup names the
    // campaign — another campaign may hold the same code.
    const { data: campaignId } = await supabase.rpc('lucky_lakh_campaign_id');
    if (!campaignId) {
      return { success: false, error: INVALID_CODE_ERROR, reason: 'invalid_code' };
    }
    const { data: entry, error: entryError } = await supabase
      .from(ENTRIES_TABLE)
      .select('id, campaign_id, is_disqualified')
      .eq('campaign_id', campaignId)
      .eq('participation_code', code)
      .maybeSingle();
    if (entryError) {
      console.error('Lucky Lakh vote: entry lookup failed', entryError);
      return { success: false, error: GENERIC_ERROR };
    }

    if (!entry || entry.is_disqualified) {
      return {
        success: false,
        error: INVALID_CODE_ERROR,
        reason: 'invalid_code',
      };
    }

    const { error: insertError } = await supabase.from(VOTES_TABLE).insert({
      entry_id: entry.id,
      participation_code: code,
      digit: params.digit,
    });
    if (insertError) {
      if (insertError.code === '23505') {
        return {
          success: false,
          error: 'This participation code has already voted.',
        };
      }
      console.error('Lucky Lakh vote: insert failed', insertError);
      return {
        success: false,
        error: isMissingSchema(insertError) ? NOT_READY_ERROR : GENERIC_ERROR,
      };
    }

    return { success: true };
  } catch (err) {
    console.error('Lucky Lakh vote: unexpected error', err);
    return { success: false, error: GENERIC_ERROR };
  }
}

export interface DigitVoteResult {
  /** Server clock, so the page can correct for a wrong device clock. */
  serverNow: number;
  phase: DigitVotePhase;
  /** Live counts while voting runs; all zeros once it has closed. */
  tally: DigitTallyRow[];
  totalVotes: number;
}

/**
 * Current phase and tally. Once voting closes the counts are withheld: the
 * final number is announced on WhatsApp, so the page never receives it.
 */
export async function getDigitVoteResult(): Promise<DigitVoteResult> {
  const serverNow = Date.now();
  const phase = getDigitVotePhase(serverNow);

  if (phase === 'closed') {
    return { serverNow, phase, tally: normalizeTally(null), totalVotes: 0 };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc('lucky_lakh_digit_vote_tally');
  if (error) console.error('Lucky Lakh vote: tally failed', error);
  const tally = normalizeTally(data);
  const totalVotes = tally.reduce((sum, row) => sum + row.votes, 0);

  return { serverNow, phase, tally, totalVotes };
}
