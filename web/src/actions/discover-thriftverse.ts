'use server';

import {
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
  email: string;
  whatsapp_phone: string;
  city?: string | null;
  thriftverse_username: string;
  youtube_url: string;
  instagram_url: string;
  facebook_url: string;
  tiktok_url: string;
  activity: 'tripcoins' | 'reel';
  reel_url?: string | null;
  tripcoins_reference?: string | null;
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
 * Crockford-ish alphabet: no O/0, I/1, L or U. Codes get read aloud over
 * WhatsApp and typed off screenshots, so ambiguous glyphs cost real support time.
 * 30^5 ≈ 24.3M combinations - collisions are vanishingly rare but still handled,
 * because participation_code carries a UNIQUE constraint.
 */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 5;
const MAX_CODE_ATTEMPTS = 5;

/** Nobody fills eight fields in three seconds. Anything faster is scripted. */
const MIN_FILL_MS = 3000;

/**
 * Rejection sampling rather than `byte % 30`: 256 is not a multiple of 30, so
 * plain modulo would make the first 16 symbols ~12% likelier than the rest.
 * Discarding bytes at or above the largest multiple of 30 keeps the draw
 * uniform, which is what the collision maths below assumes.
 */
function generateParticipationCode(): string {
  const limit = 256 - (256 % CODE_ALPHABET.length); // 240
  let body = '';
  while (body.length < CODE_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
    for (const byte of bytes) {
      if (byte >= limit) continue;
      body += CODE_ALPHABET[byte % CODE_ALPHABET.length];
      if (body.length === CODE_LENGTH) break;
    }
  }
  return `DT26-${body}`;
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

/**
 * PostgREST puts the constraint name in `message`
 * ("duplicate key value violates unique constraint \"...\"") while `details`
 * holds "Key (col)=(val) already exists." Matching on `details` - as
 * actions/founder-circle.ts does - never fires. Match on `message`.
 */
function mapDbError(code: string, message: string): string {
  if (code === '23505') {
    if (message.includes('dt_entries_whatsapp_phone_key')) {
      return 'This WhatsApp number has already entered. One entry per person - check your chat for your code.';
    }
    return 'A duplicate entry was detected. Please check your details.';
  }
  if (code === '23514') {
    if (message.includes('dt_entries_reel_url_required')) {
      return 'Paste the link to your posted video to enter on the reel track.';
    }
    if (message.includes('dt_entries_tripcoins_reference_required')) {
      return 'Tell us how much ThriftCoin you loaded and when.';
    }
    return 'Some of your details did not pass validation. Please review the form.';
  }
  return 'Failed to submit your entry. Please try again.';
}

// ─────────────────────────────────────────────
// Public - Submit Entry
// ─────────────────────────────────────────────

/**
 * The ONLY exported action for this campaign.
 *
 * Judging happens in Supabase Studio, so there is deliberately no read, update
 * or approve action here: a `'use server'` export is a public endpoint, and an
 * unauthenticated one that returns every participant's phone number would be a
 * data leak. (See actions/founder-circle.ts for the shape not to copy.)
 */
export async function submitDiscoverEntry(
  params: SubmitDiscoverEntryParams
): Promise<SubmitDiscoverEntryResult> {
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

  const email = params.email?.toLowerCase().trim();
  if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: 'Enter a valid email address.' };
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
  if (activity !== 'tripcoins' && activity !== 'reel') {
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

  const city = params.city?.trim().slice(0, 60) || null;

  // Loading coins IS the activity on this track, so the entry must record it.
  const tripcoinsReference =
    activity === 'tripcoins' ? params.tripcoins_reference?.trim().slice(0, 100) || null : null;
  if (activity === 'tripcoins' && !tripcoinsReference) {
    return { success: false, error: 'Tell us how much ThriftCoin you loaded and when.' };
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
        email,
        whatsapp_phone: whatsappPhone,
        city,
        thriftverse_username: thriftverseUsername,
        ...socials,
        activity,
        reel_url: activity === 'reel' ? reelUrl : null,
        tripcoins_reference: tripcoinsReference,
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
