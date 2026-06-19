import { Profile } from "./types/database";

/**
 * Single source of truth for onboarding routing + capability gates.
 *
 * Why this file exists: routing logic used to be duplicated and had already
 * drifted apart — signin.tsx checked `signup_step >= 6 && auth_completed` while
 * initializationThunk.ts checked `auth_completed && name && store_username`. Those
 * two definitions disagreed, which bounced freshly-onboarded "closet" users back
 * into the signup wizard. Every entry point now calls `resolveOnboardingRoute`, so
 * the definitions can never diverge again.
 *
 * Design rules:
 *  - `signup_step` is a RESUME CURSOR only — never a completion gate.
 *  - "can enter app"  → `auth_completed` (via `isOnboardingComplete`).
 *  - "can sell/list"  → `seller_onboarding_completed` (via `isSellerOnboardingComplete`).
 *  - This module is PURE (no supabase / async) so it is trivially unit-testable.
 */

export type OnboardingStatus =
  | "unauthenticated" // no auth user
  | "password_recovery" // recovery session — must change password first
  | "oauth_profile_setup" // OAuth user at step ≤1 — needs name/terms screen
  | "signup_incomplete" // mid-signup — resume at `resumeStep`
  | "profile_incomplete" // auth done but required profile fields missing / no profile row
  | "ready"; // full app access

export interface OnboardingRoute {
  status: OnboardingStatus;
  /** Only set for `signup_incomplete` — the seller-wizard screen to resume at. */
  resumeStep?: number;
}

/** Minimal auth-user shape so this module needn't import supabase types. */
export interface OnboardingUser {
  app_metadata?: { provider?: string } | null;
}

/** Subset of Profile the helpers actually read — keeps tests lightweight. */
type ProfileLike = Pick<
  Profile,
  | "auth_completed"
  | "name"
  | "store_username"
  | "signup_step"
  | "seller_onboarding_completed"
  | "seller_data"
  | "phone_number"
  | "payment_username"
  | "payment_qr_image"
>;

/**
 * Account onboarding complete → the user may enter the app.
 * Replaces the brittle `signup_step >= 6 && auth_completed` checks.
 */
export function isOnboardingComplete(
  profile: Pick<Profile, "auth_completed" | "name" | "store_username"> | null,
): boolean {
  return (
    !!profile &&
    profile.auth_completed === true &&
    !!profile.name &&
    !!profile.store_username
  );
}

/**
 * Seller onboarding complete → the user may list products and get a public
 * store URL. Prefers the explicit flag; falls back to deriving from the seller
 * dataset so users not yet covered by the 025 backfill aren't mis-gated.
 */
export function isSellerOnboardingComplete(
  profile:
    | (Pick<
        Profile,
        | "seller_onboarding_completed"
        | "seller_data"
        | "phone_number"
        | "payment_username"
        | "payment_qr_image"
      > & Record<string, any>)
    | null,
): boolean {
  if (!profile) return false;
  if (profile.seller_onboarding_completed === true) return true;
  // Derived fallback: the full step-4 + step-5 dataset is present.
  return !!(
    profile.seller_data?.district &&
    profile.phone_number &&
    profile.payment_username &&
    profile.payment_qr_image
  );
}

/**
 * Compute where an authenticated (or not) user should go. Recovery detection is
 * async (JWT/AsyncStorage), so the caller passes the result in via `opts`.
 */
export function resolveOnboardingRoute(
  profile: ProfileLike | null,
  user: OnboardingUser | null,
  opts: { recoveryPending?: boolean } = {},
): OnboardingRoute {
  if (!user) return { status: "unauthenticated" };
  if (opts.recoveryPending) return { status: "password_recovery" };
  // No profile row yet (e.g. OAuth user before profile creation) → complete it.
  if (!profile) return { status: "profile_incomplete" };

  // Account onboarding not finished → resume the right screen.
  if (!profile.auth_completed) {
    const provider = user.app_metadata?.provider;
    const isOAuth = provider === "google" || provider === "apple";
    if (isOAuth && (profile.signup_step ?? 0) <= 1) {
      return { status: "oauth_profile_setup" };
    }
    const resumeStep = Math.min(6, Math.max(2, (profile.signup_step ?? 1) + 1));
    return { status: "signup_incomplete", resumeStep };
  }

  // Account complete but required fields missing → finish the profile.
  if (!profile.name || !profile.store_username) {
    return { status: "profile_incomplete" };
  }

  return { status: "ready" };
}
