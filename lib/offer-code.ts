/** Seller offer-code rules and durations. No React, no network. */

export const OFFER_CODE_REGEX = /^[A-Z0-9_-]{4,24}$/;
// The Thriftverse fee (a % that depends on the seller, migration 085) has to
// survive the discount.
export const MAX_DISCOUNT_PERCENT = 90;

export const DURATION_OPTIONS = [
  { label: "1 day", hours: 24 },
  { label: "2 days", hours: 48 },
  { label: "3 days", hours: 72 },
  { label: "5 days", hours: 120 },
  { label: "1 week", hours: 168 },
  { label: "2 weeks", hours: 336 },
  { label: "1 month", hours: 720 },
  { label: "2 months", hours: 1440 },
  { label: "3 months", hours: 2160 },
  { label: "6 months", hours: 4320 },
];

/** Snaps a live code's remaining time onto the closest duration chip. */
export function closestDurationHours(expiresAt: string, now: number = Date.now()): number {
  const remainingMs = new Date(expiresAt).getTime() - now;
  if (remainingMs <= 0) return DURATION_OPTIONS[0].hours;
  const remainingHours = Math.max(1, Math.ceil(remainingMs / 3_600_000));
  return DURATION_OPTIONS.reduce(
    (closest, option) => (Math.abs(option.hours - remainingHours) < Math.abs(closest - remainingHours) ? option.hours : closest),
    DURATION_OPTIONS[0].hours,
  );
}

export interface OfferCodeErrors {
  code: string;
  discount: string;
}

/** Empty strings mean the field is fine. */
export function validateOfferCode(code: string, discount: string): OfferCodeErrors {
  const percent = Number(discount);
  return {
    code: OFFER_CODE_REGEX.test(code.trim().toUpperCase()) ? "" : "4–24 characters: letters, numbers, hyphens or underscores.",
    discount:
      Number.isFinite(percent) && percent > 0 && percent <= MAX_DISCOUNT_PERCENT
        ? ""
        : `Enter a discount between 1% and ${MAX_DISCOUNT_PERCENT}%.`,
  };
}

export function isExpired(expiresAt: string | null, now: number = Date.now()): boolean {
  return !!expiresAt && new Date(expiresAt).getTime() <= now;
}
