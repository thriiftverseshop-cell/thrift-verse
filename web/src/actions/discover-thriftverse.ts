'use server';

import {
  areEntriesClosed,
  DT_CAMPAIGN,
  DT_PLATFORMS,
  isPlatformUrl,
  normalizeProfileUrl,
} from '@/lib/campaigns/discover-thriftverse';
import { createServiceRoleClient } from '@/lib/supabase/server';

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface SubmitDiscoverEntryParams {
  full_name: string;
  whatsapp_phone: string;
  thriftverse_username: string;
  youtube_url: string;
  instagram_url: string;
  facebook_url: string;
  tiktok_url: string;
  activity: 'thriftcoins' | 'reel';
  reel_url?: string | null;
  /** YYYY-MM-DD. Required on the thriftcoins track. */
  thriftcoins_loaded_on?: string | null;
  source?: string | null;
  /** Honeypot. Any non-empty value means a field humans can't see got filled. */
  website?: string;
  /** Milliseconds between the form mounting and submit. Client-supplied. */
  elapsed_ms?: number;
}

export interface SubmitDiscoverEntryResult {
  success: boolean;
  code?: string;
  error?: string;
}

// ─────────────────────────────────────────────
// Participation code
// ─────────────────────────────────────────────

/**
 * Digits only: codes get read aloud over WhatsApp and typed off screenshots,
 * and a number pad leaves nothing to mishear. 10^6 = 1M combinations -
 * collisions are rare but still handled, because participation_code carries a
 * UNIQUE constraint.
 */
const CODE_ALPHABET = '0123456789';
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 5;

/** Nobody fills eight fields in three seconds. Anything faster is scripted. */
const MIN_FILL_MS = 3000;

/**
 * Rejection sampling rather than `byte % 10`: 256 is not a multiple of 10, so
 * plain modulo would make 0-5 slightly likelier than 6-9. Discarding bytes at
 * or above the largest multiple of 10 keeps the draw uniform.
 */
function generateParticipationCode(): string {
  const limit = 256 - (256 % CODE_ALPHABET.length); // 250
  let body = '';
  while (body.length < CODE_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
    for (const byte of bytes) {
      if (byte >= limit) continue;
      body += CODE_ALPHABET[byte % CODE_ALPHABET.length];
      if (body.length === CODE_LENGTH) break;
    }
  }
  return body;
}

// ─────────────────────────────────────────────
// Normalization
// ─────────────────────────────────────────────

/**
 * Collapse every accepted spelling of a Nepali mobile to E.164.
 * Without this the UNIQUE constraint is decorative: `9812345678` and
 * `+977 98-1234-5678` would sit in the table as two separate entries.
 */
function normalizeNepaliPhone(raw: string): string | null {
  let local = raw.replace(/\D/g, '');
  if (local.startsWith('977')) local = local.slice(3);
  if (local.startsWith('0')) local = local.slice(1);
  if (!/^9[678]\d{8}$/.test(local)) return null;
  return `+977${local}`;
}

/**
 * The Thriftverse app username, which people type as `@name` or `name`.
 * Stored bare so the dashboard is greppable and every row looks alike.
 */
function normalizeHandle(raw: string, maxLength = 50): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .slice(0, maxLength);
}

// ─────────────────────────────────────────────
// Errors
// ─────────────────────────────────────────────

const DUPLICATE_PHONE_ERROR =
  'This WhatsApp number has already entered. One entry per person - check your chat for your code.';

/**
 * PostgREST puts the constraint name in `message`
 * ("duplicate key value violates unique constraint \"...\"") while `details`
 * holds "Key (col)=(val) already exists." Matching on `details` - as
 * actions/founder-circle.ts does - never fires. Match on `message`.
 */
function mapDbError(code: string, message: string): string {
  if (code === '23505') {
    if (message.includes('dt_entries_whatsapp_phone_key')) {
      return DUPLICATE_PHONE_ERROR;
    }
    return 'A duplicate entry was detected. Please check your details.';
  }
  if (code === '23514') {
    if (message.includes('dt_entries_reel_url_required')) {
      return 'Paste the link to your posted video to enter on the reel track.';
    }
    if (message.includes('dt_entries_thriftcoins_date_required')) {
      return 'Tell us the date you loaded your ThriftCoin.';
    }
    return 'Some of your details did not pass validation. Please review the form.';
  }
  return 'Failed to submit your entry. Please try again.';
}

// ─────────────────────────────────────────────
// Public - Submit Entry
// ─────────────────────────────────────────────

/**
 * Early duplicate check so the form can flag a used number before submit.
 * Answers only yes/no for the one number asked about - never returns rows.
 * Advisory: the UNIQUE constraint on insert stays the real guarantee, since
 * two people can pass this check with the same number at the same moment.
 */
export async function checkWhatsappAvailable(
  rawPhone: string
): Promise<{ available: boolean; error?: string }> {
  const whatsappPhone = normalizeNepaliPhone(rawPhone ?? '');
  // Format errors are the client schema's job; nothing to look up.
  if (!whatsappPhone) return { available: true };

  try {
    const supabase = createServiceRoleClient();
    const { count, error } = await supabase
      .from('discover_thriftverse_entries')
      .select('id', { count: 'exact', head: true })
      .eq('whatsapp_phone', whatsappPhone);

    // Fail open: a lookup hiccup must not block a genuine entrant. The insert
    // still rejects a real duplicate.
    if (error) {
      console.error('Error checking discover thriftverse phone:', error);
      return { available: true };
    }
    return count ? { available: false, error: DUPLICATE_PHONE_ERROR } : { available: true };
  } catch (err) {
    console.error('Unexpected error checking discover thriftverse phone:', err);
    return { available: true };
  }
}

/**
 * Judging happens in Supabase Studio, so there is deliberately no read, update
 * or approve action here: a `'use server'` export is a public endpoint, and an
 * unauthenticated one that returns every participant's phone number would be a
 * data leak. (See actions/founder-circle.ts for the shape not to copy.)
 */
export async function submitDiscoverEntry(
  params: SubmitDiscoverEntryParams
): Promise<SubmitDiscoverEntryResult> {
  // The page hides the form after the cutoff, but a tab left open (or a direct
  // POST) can still reach this, so the deadline is enforced here too.
  if (areEntriesClosed()) {
    return {
      success: false,
      error: `Entries for ${DT_CAMPAIGN.name} closed on Oct 21. Follow our WhatsApp channel for the winner announcement.`,
    };
  }

  // ── Soft abuse signals ──────────────────────
  // Recorded, never enforced. A password manager can fill a hidden field for a
  // real person, and a slow phone can misreport elapsed time - silently
  // dropping a genuine entrant costs more than a row you can filter at judging.
  const spamFlags: string[] = [];
  if (params.website && params.website.trim().length > 0) spamFlags.push('honeypot');
  if (typeof params.elapsed_ms === 'number' && params.elapsed_ms < MIN_FILL_MS) {
    spamFlags.push('too_fast');
  }

  // ── Server-side validation ──────────────────
  // The client validates too, but a server action is a public endpoint and the
  // client schema is not a security boundary.
  const fullName = params.full_name?.trim();
  if (!fullName || fullName.length < 2 || fullName.length > 100) {
    return { success: false, error: 'Full name must be between 2 and 100 characters.' };
  }

  const whatsappPhone = normalizeNepaliPhone(params.whatsapp_phone ?? '');
  if (!whatsappPhone) {
    return { success: false, error: 'Enter a valid Nepali mobile number (e.g. 98XXXXXXXX).' };
  }

  const thriftverseUsername = normalizeHandle(params.thriftverse_username ?? '', 50);
  if (thriftverseUsername.length < 2) {
    return { success: false, error: 'Enter your Thriftverse app username.' };
  }

  // All four profile links are required - one link cannot evidence a follow on
  // the other three, which is the whole point of collecting them. Each is
  // checked against its platform's hosts: a link to the wrong network is
  // worthless at judging, and that is the only failure worth rejecting on.
  const socials: Record<string, string> = {};
  for (const platform of DT_PLATFORMS) {
    const raw = (params[platform.field] ?? '').toString();
    if (raw.trim().length === 0) {
      return { success: false, error: `Paste the link to your ${platform.label} profile.` };
    }
    if (raw.length > 300 || !isPlatformUrl(raw, platform.hosts)) {
      return {
        success: false,
        error: `That doesn't look like a ${platform.label} profile link.`,
      };
    }
    socials[platform.field] = normalizeProfileUrl(raw)!;
  }

  const activity = params.activity;
  if (activity !== 'thriftcoins' && activity !== 'reel') {
    return { success: false, error: 'Choose one activity to complete.' };
  }

  const reelUrl = params.reel_url?.trim() || null;
  if (activity === 'reel') {
    if (!reelUrl) {
      return { success: false, error: 'Paste the link to your posted video.' };
    }
    if (reelUrl.length > 500 || !/^https?:\/\/\S+\.\S+/i.test(reelUrl)) {
      return { success: false, error: 'Enter a valid video URL starting with https://' };
    }
  }

  // Loading coins IS the activity on this track, so the entry must record when.
  let thriftcoinsLoadedOn: string | null = null;
  if (activity === 'thriftcoins') {
    const raw = params.thriftcoins_loaded_on?.trim() || '';
    if (!raw) {
      return { success: false, error: 'Tell us the date you loaded your ThriftCoin.' };
    }
    // Round-trip rather than trusting Date.parse: it silently rolls 2026-02-31
    // over to 2026-03-03 instead of reporting NaN, so a shape check alone would
    // let impossible dates through.
    const parsed = new Date(`${raw}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(raw) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== raw
    ) {
      return { success: false, error: 'Pick a valid date for your ThriftCoin load.' };
    }
    // The runtime is UTC while entrants are on UTC+5:45, so UTC "today" can lag
    // Nepal by a day. One day of slack keeps a legitimate same-day load from
    // being rejected as a future date.
    const utcNow = new Date();
    const cutoff = new Date(Date.UTC(utcNow.getUTCFullYear(), utcNow.getUTCMonth(), utcNow.getUTCDate() + 1))
      .toISOString()
      .slice(0, 10);
    if (raw > cutoff) {
      return { success: false, error: 'That date is in the future.' };
    }
    if (DT_CAMPAIGN.loadWindowStart && raw < DT_CAMPAIGN.loadWindowStart) {
      return { success: false, error: 'That date is before the campaign started.' };
    }
    thriftcoinsLoadedOn = raw;
  }
  const source = params.source?.trim().slice(0, 200) || null;

  // ── Insert, retrying only on a code collision ──
  try {
    const supabase = createServiceRoleClient();

    for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
      const participationCode = generateParticipationCode();

      const { error } = await supabase.from('discover_thriftverse_entries').insert({
        participation_code: participationCode,
        full_name: fullName,
        whatsapp_phone: whatsappPhone,
        thriftverse_username: thriftverseUsername,
        ...socials,
        activity,
        reel_url: activity === 'reel' ? reelUrl : null,
        thriftcoins_loaded_on: thriftcoinsLoadedOn,
        source,
        spam_flags: spamFlags,
      });

      if (!error) {
        return { success: true, code: participationCode };
      }

      // Only a code clash is worth retrying - a duplicate phone is a real answer.
      const isCodeCollision =
        error.code === '23505' && error.message.includes('dt_entries_code_key');

      if (isCodeCollision && attempt < MAX_CODE_ATTEMPTS) continue;

      console.error('Error creating discover thriftverse entry:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
        attempt,
      });
      return { success: false, error: mapDbError(error.code, error.message) };
    }

    return { success: false, error: 'Could not issue a participation code. Please try again.' };
  } catch (error) {
    console.error('Failed to submit discover thriftverse entry:', error);
    return { success: false, error: 'Something went wrong. Please try again.' };
  }
}
