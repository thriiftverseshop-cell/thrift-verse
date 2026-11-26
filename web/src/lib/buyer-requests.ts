/**
 * Buyer requests - shared constants and pure helpers.
 *
 * Kept free of 'use server' so both the form (client) and the server actions
 * can import it. The server stays the authority: expiry is always recomputed
 * there from the urgency, never taken from the client.
 */

export const URGENCIES = [
  { value: 'asap', label: 'ASAP', hint: 'Within 3 days', liveDays: 7 },
  { value: 'week', label: 'This week', hint: 'Within 1 week', liveDays: 14 },
  { value: 'two_weeks', label: 'In 2 weeks', hint: 'Within 2 weeks', liveDays: 21 },
  { value: 'month', label: 'This month', hint: 'Within a month', liveDays: 30 },
  { value: 'browsing', label: 'No rush', hint: 'Just browsing', liveDays: 45 },
] as const;

export type Urgency = (typeof URGENCIES)[number]['value'];

export const URGENCY_VALUES = URGENCIES.map((u) => u.value) as readonly Urgency[];

export const BUDGET_PRESETS = [
  { label: 'Under 1,000', min: 0, max: 1000 },
  { label: '1,000 – 3,000', min: 1000, max: 3000 },
  { label: '3,000 – 7,000', min: 3000, max: 7000 },
  { label: '7,000+', min: 7000, max: 20000 },
] as const;

/** Highest budget we accept - a typo guard, not a real ceiling. */
export const MAX_BUDGET = 10_000_000;

/** Open requests one WhatsApp number may hold at once. */
export const MAX_OPEN_REQUESTS_PER_PHONE = 3;

/** A buyer may keep a request alive this many times past its first window. */
export const MAX_RENEWALS = 2;

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const REQUEST_PHOTO_BUCKET = 'request-photos';

/** Contact details are wiped this long after a request closes or expires. */
export const RETENTION_DAYS = 90;

/** The "still looking?" nudge goes out this long before expiry. */
export const REMINDER_LEAD_HOURS = 24;

export const LIVE_STATUSES = ['open', 'contacted', 'sourcing', 'matched'] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export function liveDaysFor(urgency: Urgency): number {
  return URGENCIES.find((u) => u.value === urgency)?.liveDays ?? 30;
}

/** When a request created (or renewed) at `from` stops being live. */
export function expiryFor(urgency: Urgency, from: Date = new Date()): Date {
  return new Date(from.getTime() + liveDaysFor(urgency) * DAY_MS);
}

/**
 * Collapse every accepted spelling of a Nepali mobile to E.164, so
 * `9812345678` and `+977 98-1234-5678` are the same buyer.
 */
export function normalizeNepaliPhone(raw: string): string | null {
  let local = raw.replace(/\D/g, '');
  if (local.startsWith('977')) local = local.slice(3);
  if (local.startsWith('0')) local = local.slice(1);
  if (!/^9[678]\d{8}$/.test(local)) return null;
  return `+977${local}`;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Descriptions are shown to sellers later, and a buyer must not be able to
 * leak a number or address into public text. Phase 1 stores the text as typed
 * (admins only see it); this is what any public view must apply.
 */
export function stripContactDetails(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[hidden]')
    .replace(/(?:\+?\d[\s-]?){8,}/g, '[hidden]')
    .replace(/https?:\/\/\S+/gi, '[link]');
}

export function formatNpr(amount: number): string {
  return `NPR ${amount.toLocaleString('en-IN')}`;
}
