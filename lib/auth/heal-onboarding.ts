import { supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/types/database";

/**
 * Backfill the completion flags on accounts that predate the current flow.
 *
 * Verification is now the END of onboarding: signup-step2 marks the profile
 * complete the moment the emailed code checks out. Accounts created before that
 * — or by the `handle_new_user_profile()` trigger, which seeds signup_step 1 and
 * auth_completed false — are left claiming to be mid-wizard forever. The
 * resolver then routes them into signup on every launch and every sign-in, with
 * no way out: they are already authenticated, so signUp cannot re-run.
 *
 * The heal is deliberately narrow. It fires only when the account is, by the
 * current definition, already finished:
 *   - email/password provider (OAuth has its own profile-setup screen, and
 *     healing would skip it),
 *   - the email is confirmed,
 *   - the profile carries both a name and a handle.
 *
 * Returns the patched profile, or the original when nothing needed doing. A
 * failed write is never fatal — the caller proceeds with what it had.
 */
export async function healOnboardingFlags(
  profile: Profile | null,
  user: { id: string; email_confirmed_at?: string | null; app_metadata?: { provider?: string } | null } | null,
): Promise<Profile | null> {
  if (!profile || !user) return profile;
  if (profile.auth_completed === true) return profile;

  const provider = user.app_metadata?.provider ?? "email";
  if (provider !== "email") return profile;
  if (!user.email_confirmed_at) return profile;
  if (!profile.name || !profile.store_username) return profile;

  const patch = {
    auth_completed: true,
    signup_step: 6,
    // Null reads as "no type set" in settings and store verification, which
    // hides the seller section outright. Every account starts as a closet.
    seller_type: profile.seller_type ?? "closet",
  };

  try {
    const { error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", user.id);

    if (error) {
      console.warn("[heal-onboarding] Could not backfill flags:", error.message);
      return profile;
    }

    console.log("[heal-onboarding] Backfilled completion flags for", profile.store_username);
    return { ...profile, ...patch } as Profile;
  } catch (error) {
    console.warn("[heal-onboarding] Backfill threw:", error);
    return profile;
  }
}
