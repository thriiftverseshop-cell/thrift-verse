/**
 * Open Store — signup for `seller_type: "store"` accounts.
 *
 * This is a SEPARATE flow from the closet signup wizard in `app/(auth)`. A
 * closet user creates an account first and opts into selling later; a store
 * owner comes here from the welcome screen and signs up as a store from the
 * first screen. Neither flow may route into the other.
 *
 * Route order and step count live here so the header counter ("3 / 5") and each
 * step's next/back wiring can never drift apart.
 */
export const OPEN_STORE_ROUTES = [
  "/open-store/create", //       1 — store identity + account credentials
  "/open-store/verify", //       2 — email OTP; the account is created here
  "/open-store/presence", //     3 — bio, location, socials
  "/open-store/payout", //       4 — eSewa ID + payout QR
  "/open-store/verification", // 5 — optional verified badge
] as const;

export const OPEN_STORE_TOTAL_STEPS = OPEN_STORE_ROUTES.length;

/** Where "Start setup" goes from the intro. */
export const OPEN_STORE_FIRST_STEP = "/open-store/create" as const;

/** Rough completion time shown on the intro chip. */
export const OPEN_STORE_ESTIMATE = "about 2 minutes";

/**
 * `?mode=complete` on presence / payout / verification: an EXISTING store
 * finishing what the legacy signup never asked for, sent from the confirm
 * screen. Same screens, but no step counter, back goes to confirm, and the end
 * of the flow is the dashboard rather than "your store is live".
 */
export const OPEN_STORE_COMPLETE_MODE = "complete" as const;

/**
 * Adds the complete-mode param to a store-setup route when it applies. A route
 * that already carries a query (resume can hand back a complete-mode route) is
 * returned as-is, so wrapping twice never doubles the param.
 */
export function openStoreRoute(route: string, completing: boolean): string {
  if (!completing || route.includes("?")) return route;
  return `${route}?mode=${OPEN_STORE_COMPLETE_MODE}`;
}
