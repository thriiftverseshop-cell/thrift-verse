import { Profile } from "./types/database";
import { NEPAL_PHONE_REGEX } from "./validations/signup-step4";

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
 * Why the blocking phone modal should open, or null when it shouldn't:
 *  - "missing": a seller finished setup but never saved a number (legacy).
 *  - "invalid": any account whose saved number isn't a Nepali mobile — old
 *    numbers from before the 96/97/98 rule (migration 087). Closets included,
 *    since they did give a number.
 * Checks the regex rather than profiles.phone_needs_update so it works before
 * 087 is applied.
 */
export function phonePromptReason(
  profile: Parameters<typeof isSellerOnboardingComplete>[0],
): "missing" | "invalid" | null {
  if (!profile) return null;
  const phone = profile.phone_number?.trim();
  if (phone) return NEPAL_PHONE_REGEX.test(phone) ? null : "invalid";
  return isSellerOnboardingComplete(profile) ? "missing" : null;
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

/**
 * Where "back" should go from a given onboarding step. Pure + resume-safe: it
 * encodes the wizard's real sequence rather than relying on the navigation stack,
 * which is empty after an app-kill resume (screens are entered via router.replace).
 * Callers should `router.replace(previousOnboardingRoute(...))` so back behaves
 * identically whether the user walked forward or was dropped straight onto a step.
 *
 * Sequence (mirrors the forward logic in step 3/5/6):
 *   1 → signin           (first step; nothing before it in the wizard)
 *   2 → step 1           (edit email/name, re-send code)
 *   3 → EXIT to home     (first POST-verification step; going back to the OTP
 *                         screen is nonsensical — the email is already confirmed.
 *                         Progress persists server-side via signup_step, so the
 *                         resolver resumes them here on next launch.)
 *   4 → step 3
 *   5 → step 4
 *   6 → step 3 (closet)  |  step 5 (store)
 */
export function previousOnboardingRoute(
  currentStep: number,
  opts: { sellerType?: string | null } = {},
) {
  switch (currentStep) {
    case 1:
      return "/(auth)/signin";
    case 2:
      return "/(auth)/signup-step1";
    case 3:
      return "/(tabs)/home";
    case 4:
      return "/(auth)/signup-step3";
    case 5:
      return "/(auth)/signup-step4";
    case 6:
      return opts.sellerType === "closet"
        ? "/(auth)/signup-step3"
        : "/(auth)/signup-step5";
    default:
      return "/(auth)/signin";
  }
}
