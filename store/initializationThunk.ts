import { getSignupDraft, isSignupDraftResumable } from "@/lib/auth/signupDraft";
import { getUserProfile } from "@/lib/database-helpers";
import { healOnboardingFlags } from "@/lib/auth/heal-onboarding";
import { isNetworkError } from "@/lib/fetch-with-retry";
import { resolveOnboardingRoute } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import { Profile } from "@/lib/types/database";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncThunk } from "@reduxjs/toolkit";

type AppInitStatus =
  | "initializing"
  | "checking_profile"
  | "oauth_profile_setup" // OAuth user at step 1 — needs name/terms screen
  | "signup_incomplete" // Email user mid-signup — resume at resumeStep
  | "verification_pending" // Unconfirmed signup (draft exists, no session) — resume at OTP
  | "profile_incomplete" // Auth done but required profile fields missing
  | "password_recovery" // Recovery session active — must change password before entering app
  | "ready"
  | "unauthenticated"
  // Signed in, but the server couldn't be reached — nothing can be decided
  // (profile, onboarding step), so ask to retry instead of guessing.
  | "offline";

// A RECENT signup draft in AsyncStorage with NO session means the user got an
// emailed code (verify-then-create: signUp() made an unconfirmed auth user) but
// killed the app before verifying. Route them back to the OTP screen to finish,
// instead of dropping to guest mode where they'd hit "account not found" /
// "already registered".
//
// The age check is what keeps this from becoming a trap: a draft outlives the
// code by any amount of time, so without it a single abandoned signup sends the
// user to the OTP screen on every launch, ahead of the sign-in screen they were
// actually trying to reach.
async function hasPendingVerification(): Promise<boolean> {
  return isSignupDraftResumable(await getSignupDraft());
}

// Decode JWT AMR claim to detect recovery sessions without an extra network call.
// Recovery sessions have amr: [{ method: "recovery" }] per the OIDC spec.
function isRecoverySession(accessToken: string): boolean {
  try {
    const payload = accessToken.split(".")[1];
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padding = "=".repeat((4 - (base64.length % 4)) % 4);
    const decoded = JSON.parse(atob(base64 + padding));
    return (
      Array.isArray(decoded?.amr) &&
      decoded.amr.some((m: { method: string }) => m.method === "recovery")
    );
  } catch {
    return false;
  }
}

interface InitializationResult {
  status: AppInitStatus;
  user: any | null;
  profile: Profile | null;
  /** For signup_incomplete — the seller-wizard screen to resume at. */
  resumeStep?: number;
}

/**
 * Initialize app by fetching user and profile, then determining routing status.
 *
 * Flow:
 * 1. Check if user is authenticated
 * 2. If no user → unauthenticated
 * 3. If user exists → fetch profile from database
 * 4. Based on profile.auth_completed and profile.signup_step, determine next screen
 *
 * Logs each step for debugging persistence and signup flow issues.
 */
export const initializeApp = createAsyncThunk(
  "app/initialize",
  async (_, { rejectWithValue }) => {
    try {
      console.log("\n🚀 [STEP 1] App initialization started\n");

      // ──────────────────────────────────────────────────────────────
      // STEP 1: Fetch authenticated user from Supabase Auth
      // ──────────────────────────────────────────────────────────────
      console.log("📱 [STEP 1.1] Fetching user from Supabase Auth...");

      let user = null;
      let userError = null;

      try {
        const result = await supabase.auth.getUser();
        user = result.data?.user || null;
        userError = result.error;
      } catch (err) {
        console.warn("⚠️  [STEP 1.1] Auth check threw error:", err);
        userError = err;
      }

      if (userError) {
        console.warn(
          "⚠️  [STEP 1.1] Auth error (may be expected):",
          userError instanceof Error ? userError.message : userError,
        );
        // Couldn't reach Supabase — that isn't "signed out". If a session is
        // stored on the device (read locally, no network), stay signed in.
        if (isNetworkError(userError)) {
          const { data: stored } = await supabase.auth.getSession();
          if (stored.session) {
            console.log("➡️  Status: OFFLINE → Session kept, waiting for network\n");
            return { status: "offline", user: stored.session.user, profile: null } as InitializationResult;
          }
        }
        // No session. But a pending signup draft means the user is mid-verification
        // (killed the app before entering the OTP) — resume the OTP screen instead.
        if (await hasPendingVerification()) {
          console.log("➡️  Status: VERIFICATION_PENDING → Resume OTP screen\n");
          return {
            status: "verification_pending",
            user: null,
            profile: null,
          } as InitializationResult;
        }
        // Auth errors are expected when no session exists - treat as unauthenticated
        console.log("➡️  Status: UNAUTHENTICATED → Redirect to signin\n");
        return {
          status: "unauthenticated",
          user: null,
          profile: null,
        } as InitializationResult;
      }

      if (!user) {
        console.log("⚠️  [STEP 1.2] No authenticated user found");
        // No session but a pending signup draft → resume the OTP verification screen.
        if (await hasPendingVerification()) {
          console.log("➡️  Status: VERIFICATION_PENDING → Resume OTP screen\n");
          return {
            status: "verification_pending",
            user: null,
            profile: null,
          } as InitializationResult;
        }
        console.log("➡️  Status: UNAUTHENTICATED → Redirect to signin\n");
        return {
          status: "unauthenticated",
          user: null,
          profile: null,
        } as InitializationResult;
      }

      console.log(`✅ [STEP 1.2] User authenticated: ${user.id}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Provider: ${user.app_metadata?.provider || "email"}\n`);

      // ──────────────────────────────────────────────────────────────
      // STEP 1.3: Detect recovery sessions (forgot-password flow)
      // Primary: AsyncStorage flag set by onAuthStateChange PASSWORD_RECOVERY.
      // Fallback: decode JWT AMR claim (amr: [{method:"recovery"}]).
      // Either condition forces password change before entering the app.
      // ──────────────────────────────────────────────────────────────
      const recoveryPending = await AsyncStorage.getItem("@thriftverse:recovery_pending");
      if (recoveryPending === "true") {
        console.log("🔑 [STEP 1.3] Recovery pending flag set — redirecting to password change\n");
        return {
          status: "password_recovery",
          user,
          profile: null,
        } as InitializationResult;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (accessToken && isRecoverySession(accessToken)) {
        console.log("🔑 [STEP 1.3] Recovery session detected via JWT AMR — redirecting to password change\n");
        return {
          status: "password_recovery",
          user,
          profile: null,
        } as InitializationResult;
      }

      // ──────────────────────────────────────────────────────────────
      // STEP 2: Fetch user profile from database
      // ──────────────────────────────────────────────────────────────
      console.log("📋 [STEP 2.1] Fetching profile from database...");
      const profileResult = await getUserProfile(user.id);

      // A network failure is not "no profile" — never send an existing user to
      // profile setup (whose back button signs them out) because of bad signal.
      if (!profileResult.success && "network" in profileResult && profileResult.network) {
        console.log("➡️  Status: OFFLINE → Profile couldn't be loaded\n");
        return { status: "offline", user, profile: null } as InitializationResult;
      }

      if (!profileResult.success || !profileResult.data) {
        console.log("⚠️  [STEP 2.2] No profile found in database");
        console.log(
          "➡️  Status: PROFILE_INCOMPLETE → Need to create profile\n",
        );
        return {
          status: "profile_incomplete",
          user,
          profile: null,
        } as InitializationResult;
      }

      // Accounts created before verification became the end of onboarding still
      // claim to be mid-wizard. Backfill them here, before the resolver reads
      // the flags, or they are routed into signup on every single launch.
      const profile = (await healOnboardingFlags(
        profileResult.data as Profile,
        user,
      )) as Profile;
      console.log(`✅ [STEP 2.2] Profile found: ${profile.store_username}`);
      console.log(`   signup_step: ${profile.signup_step}`);
      console.log(`   auth_completed: ${profile.auth_completed}\n`);

      // ──────────────────────────────────────────────────────────────
      // STEP 3: Determine app status via the single onboarding resolver.
      // Recovery was already handled above (async), so it's not re-checked here.
      // This is the SAME function signin.tsx uses, so the two can't diverge.
      // ──────────────────────────────────────────────────────────────
      const route = resolveOnboardingRoute(profile, user);
      console.log(
        `🎯 [STEP 3] Onboarding route: ${route.status}` +
          (route.resumeStep ? ` (resume step ${route.resumeStep})` : "") +
          "\n",
      );
      return {
        status: route.status,
        resumeStep: route.resumeStep,
        user,
        profile,
      } as InitializationResult;
    } catch (error) {
      if (isNetworkError(error)) {
        console.warn("⚠️  [WARNING] Network unavailable during initialization");
        return { status: "offline", user: null, profile: null } as InitializationResult;
      }
      console.warn(
        "⚠️  [WARNING] Error during initialization (treating as unauthenticated):",
        error,
      );
      // On any unexpected error, treat as unauthenticated to avoid blocking app startup
      return {
        status: "unauthenticated",
        user: null,
        profile: null,
      } as InitializationResult;
    }
  },
);
