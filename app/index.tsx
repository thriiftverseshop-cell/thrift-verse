import { OfflineRetry } from "@/components/app-launch";
import {
  fetchCategories,
  initializeApp,
  loadFromProfile,
  setGuestMode,
  setProfile,
  setUser,
} from "@/store";
import { consumeReturnTo } from "@/lib/auth-return";
import { restorePendingEsewaIntent } from "@/lib/payments/esewaIntent";
import { resolveOpenStoreResume } from "@/lib/open-store";
import { enforceRememberMeOnLaunch } from "@/lib/auth/rememberMe";
import { useAppDispatch } from "@/store/hooks";
import { router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { View } from "react-native";

type AppStatus =
  | "initializing"
  | "oauth_profile_setup"
  | "signup_incomplete"
  | "verification_pending"
  | "profile_incomplete"
  | "password_recovery"
  | "ready"
  | "unauthenticated"
  | "offline";

export default function Index() {
  const dispatch = useAppDispatch();
  const [appStatus, setAppStatus] = useState<AppStatus>("initializing");
  const [resumeStep, setResumeStep] = useState<number | undefined>(undefined);
  // An unfinished STORE signup (app/open-store). Resolved here where the fresh
  // profile is in hand, and consumed before any closet branch below — a store
  // account mid-signup must never be handed to the closet wizard.
  const [storeResume, setStoreResume] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  // Bumped by "Try again" on the offline screen to run start-up again.
  const [attempt, setAttempt] = useState(0);

  // ──────────────────────────────────────────────────────────────
  // INITIALIZE APP ON MOUNT
  // ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const initApp = async () => {
      try {
        // Honour "remember me" before anything reads the session: opting out
        // means the stored session is discarded on a cold start, and this
        // resolver then sees a signed-out app.
        await enforceRememberMeOnLaunch();

        // Load product categories in the background (non-blocking) so the
        // seller form and category filters have them ready.
        dispatch(fetchCategories());

        // Dispatch the initialization thunk which fetches user and profile
        const result = await dispatch(initializeApp()).unwrap();

        // Store user and profile in Redux for app-wide access
        if (result.user) {
          dispatch(setUser(result.user));
        } else if (result.status === "unauthenticated") {
          // No session — let the user browse the marketplace as a guest
          // instead of forcing them onto the sign-in screen.
          dispatch(setGuestMode(true));
        }
        if (result.profile) {
          dispatch(setProfile(result.profile));

          dispatch(loadFromProfile(result.profile));
        }

        // Offline carries no profile, which the resolver would read as "no
        // account yet" and follow a stale store draft to the OTP screen. The
        // retry screen comes first; "Try again" resolves this properly.
        setStoreResume(
          result.status === "offline"
            ? null
            : await resolveOpenStoreResume(result.profile ?? null),
        );
        setAppStatus(result.status as AppStatus);
        setResumeStep(result.resumeStep);
        setInitialized(true);
      } catch (error) {
        console.error("❌ Initialization failed:", error);
        setAppStatus("unauthenticated");
        setInitialized(true);
      }
    };

    initApp();
  }, [dispatch, attempt]);

  // ──────────────────────────────────────────────────────────────
  // NAVIGATE BASED ON APP STATUS
  // ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!initialized) return;

    const navigate = async () => {
      // Store signup left half-finished — drop the user back on the step they
      // stopped at, whatever the closet resolver made of their account. Null
      // for every closet user, so nothing below changes for them.
      if (storeResume) {
        await SplashScreen.hideAsync();
        router.replace(storeResume as any);
        return;
      }

      if (appStatus === "unauthenticated") {
        // Flow 00 · Welcome. Shown to every signed-out launch FOR NOW.
        //
        // TODO(first-run): gate this on a persisted flag so it only appears on
        // the very first launch, then fall through to guest mode:
        //
        //   const seen = await AsyncStorage.getItem("hasSeenWelcome");
        //   if (seen) { router.replace("/(tabs)/home"); return; }
        //   await AsyncStorage.setItem("hasSeenWelcome", "1");
        //
        // Guest mode stays enabled either way, so "Start thrifting" and the
        // account-gated actions behind it keep working unchanged.
        await SplashScreen.hideAsync();
        router.replace("/(auth)/welcome");
      } else if (appStatus === "oauth_profile_setup") {
        await SplashScreen.hideAsync();
        router.replace("/(auth)/google-profile-setup");
      } else if (appStatus === "signup_incomplete") {
        // resumeStep comes from the onboarding resolver (single source of truth).
        const nextStep = resumeStep ?? 2;
        await SplashScreen.hideAsync();
        router.replace(`/(auth)/signup-step${nextStep}` as any);
      } else if (appStatus === "verification_pending") {
        // Unconfirmed signup (draft exists, no session) — resume the OTP screen so
        // the user can finish verifying instead of being stranded in guest mode.
        await SplashScreen.hideAsync();
        router.replace("/(auth)/signup-step2");
      } else if (appStatus === "profile_incomplete") {
        await SplashScreen.hideAsync();
        router.replace("/(auth)/google-profile-setup");
      } else if (appStatus === "offline") {
        // Signed in but the server is unreachable: show the retry screen, keep the session.
        await SplashScreen.hideAsync();
      } else if (appStatus === "password_recovery") {
        await SplashScreen.hideAsync();
        router.replace("/(auth)/forgot-password-change");
      } else if (appStatus === "ready") {
        await SplashScreen.hideAsync();
        router.replace("/(tabs)/home");
        // Android closed the app while the buyer was in eSewa: go back to
        // where the top-up started (the campaign) and confirm it there,
        // instead of leaving them on Home with the payment unresolved.
        const topup = await restorePendingEsewaIntent();
        if (topup?.kind === "coin") {
          if (topup.returnTo) router.push(topup.returnTo as any);
          router.push("/payment/callback" as any);
          return;
        }
        // If a guest hit a gated action and just signed in (e.g. via OAuth,
        // which routes back through here), continue to where they were headed.
        const returnTo = await consumeReturnTo();
        if (returnTo) router.push(returnTo as any);
      }
    };

    navigate();
  }, [appStatus, initialized, resumeStep, storeResume]);

  if (appStatus === "offline") {
    return (
      <OfflineRetry
        onRetry={() => {
          setInitialized(false);
          setAppStatus("initializing");
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

  // Native splash screen is visible while loading — no custom UI needed
  return <View />;
}
