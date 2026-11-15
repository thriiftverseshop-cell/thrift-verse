/**
 * Lucky Lakh - final digit vote.
 *
 * Five digits of the winning code are already drawn; entrants vote for the
 * missing one. Everything the vote needs - the code pattern, the window and
 * the winner rule - lives here, as pure functions, so the server action and
 * the page can never disagree. Disposable with the rest of the campaign.
 */

/** The winning code with the voted digit marked `X`. */
export const DIGIT_VOTE_PATTERN = '6003X2';

/** Index of the voted digit in the pattern (the second-last digit). */
export const DIGIT_VOTE_POSITION = DIGIT_VOTE_PATTERN.indexOf('X');

/** Voting window: 12:00-14:00 Nepal time (UTC+5:45) on Nov 16. */
export const DIGIT_VOTE_OPENS_AT = '2026-11-16T12:00:00+05:45';
export const DIGIT_VOTE_CLOSES_AT = '2026-11-16T14:00:00+05:45';

export const DIGIT_VOTE_WINDOW_LABEL =
  'Nov 16, 12:00 PM – 2:00 PM (Nepal time)';

/** How often the page refreshes the live tally while voting is open. */
export const DIGIT_VOTE_POLL_MS = 5000;

export const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/**
 * Timer switch. Off: voting is always open - no countdown, no opening time,
 * no automatic close or reveal (server and page both follow this). On: the
 * DIGIT_VOTE_OPENS_AT / DIGIT_VOTE_CLOSES_AT window applies.
 */
export const DIGIT_VOTE_TIMER_ENABLED = true;

export type DigitVotePhase = 'upcoming' | 'open' | 'closed';

export function getDigitVotePhase(now: number = Date.now()): DigitVotePhase {
  if (!DIGIT_VOTE_TIMER_ENABLED) return 'open';
  if (now < Date.parse(DIGIT_VOTE_OPENS_AT)) return 'upcoming';
  if (now < Date.parse(DIGIT_VOTE_CLOSES_AT)) return 'open';
  return 'closed';
}

/** Milliseconds until the next phase change, or null once voting has closed. */
export function msUntilNextPhase(now: number = Date.now()): number | null {
  if (!DIGIT_VOTE_TIMER_ENABLED) return null;
  const phase = getDigitVotePhase(now);
  if (phase === 'upcoming') return Date.parse(DIGIT_VOTE_OPENS_AT) - now;
  if (phase === 'open') return Date.parse(DIGIT_VOTE_CLOSES_AT) - now;
  return null;
}

export function isDigit(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 9
  );
}

/** Participation codes are exactly 6 digits (see the entry action). */
export const PARTICIPATION_CODE_PATTERN = /^[0-9]{6}$/;

export function normalizeParticipationCode(raw: string): string {
  return raw.replace(/\s+/g, '');
}

export interface DigitTallyRow {
  digit: number;
  votes: number;
  /** ISO time of the digit's latest vote; null when it has none. */
  last_vote_at: string | null;
}

/**
 * The winning digit: most votes; on a tie, the digit that reached that count
 * first (earliest latest-vote). Null when nobody voted.
 */
export function pickWinningDigit(tally: DigitTallyRow[]): number | null {
  let best: DigitTallyRow | null = null;
  for (const row of tally) {
    if (row.votes <= 0) continue;
    if (
      !best ||
      row.votes > best.votes ||
      (row.votes === best.votes &&
        Date.parse(row.last_vote_at ?? '') <
          Date.parse(best.last_vote_at ?? ''))
    ) {
      best = row;
    }
  }
  return best ? best.digit : null;
}

/** Zero-filled 0-9 tally from whatever rows came back. */
export function normalizeTally(
  rows:
    | { digit: number; votes: number | string; last_vote_at: string | null }[]
    | null
): DigitTallyRow[] {
  const byDigit = new Map((rows ?? []).map((r) => [Number(r.digit), r]));
  return DIGITS.map((digit) => {
    const row = byDigit.get(digit);
    return {
      digit,
      votes: row ? Number(row.votes) : 0,
      last_vote_at: row?.last_vote_at ?? null,
    };
  });
}

/** "01:42:07" countdown text. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}
