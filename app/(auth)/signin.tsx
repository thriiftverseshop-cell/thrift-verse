import { LoginForm } from "@/components/forms/LoginForm";
import { BrandHeaderLayout } from "@/components/layouts";
import { CompleteYourProfileModal } from "@/components/modals/CompleteYourProfileModal";
import { ArrowRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { colors } from "@/constants/tokens";
import { useTour } from "@/contexts/TourContext";
import { useAppleSignIn } from "@/hooks/useAppleSignIn";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { consumeReturnTo } from "@/lib/auth-return";
import { resolveOpenStoreResume } from "@/lib/open-store";
import { healOnboardingFlags } from "@/lib/auth/heal-onboarding";
import { isOnboardingComplete } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import { CommonActions, useNavigation } from "expo-router/react-navigation";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useEffect, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";

WebBrowser.maybeCompleteAuthSession();

/** One-off headline scale for this screen — the app-wide `display` stays 36/42. */
const TITLE = { fontSize: 32, lineHeight: 38 } as const;

/**
 * The outline pill shared by both OAuth buttons. Secondary height (46), not the
 * hero step — "Sign in" is the one primary on this screen.
 */
const OAUTH_BUTTON =
  "flex-row items-center justify-center rounded-full h-control-sm bg-white border-[1.5px] border-line-strong active:opacity-80";

export default function SignInScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const fromGuest = reason === "guest";

  // Pre-warm Chrome Custom Tabs on Android so the first OAuth call doesn't fail.
  // warmUpAsync is optional — swallow errors on devices without Google Play Services.
  useEffect(() => {
    WebBrowser.warmUpAsync().catch(() => {});
    return () => {
      WebBrowser.coolDownAsync().catch(() => {});
    };
  }, []);

  const {
    handleGoogleSignIn,
    isLoading: googleLoading,
    error: googleError,
  } = useGoogleSignIn();
  const {
    handleAppleSignIn,
    isLoading: appleLoading,
    error: appleError,
  } = useAppleSignIn();
  const [showCompleteProfileModal, setShowCompleteProfileModal] =
    useState(false);
  const [nextSignupStep, setNextSignupStep] = useState(2);

  const { startTour } = useTour();
  const oauthError = googleError || appleError;
  const oauthBusy = googleLoading || appleLoading;
  const showApple = Platform.OS === "ios";

  const handleLoginSuccess = async (): Promise<void> => {
    try {
      // Check user's signup status
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        // Fetch user's profile to check signup progress
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select(
            "signup_step, auth_completed, name, store_username, seller_type, seller_onboarding_completed, store_confirmed_at, bio, address, seller_data",
          )
          .eq("id", user.id)
          .single();

        if (profileError || !profile) {
          console.error("Failed to fetch profile:", profileError);
          await startTour();
          router.replace("/(tabs)/home");
          return;
        }

        // A store account that never finished app/open-store. It reads as
        // "complete" to the closet checks below — auth_completed and the name
        // both land at email verification — so it has to be caught first, or
        // signing back in silently drops the user at home with a store that
        // cannot sell. Null for every closet user; nothing below changes.
        const storeResume = await resolveOpenStoreResume(profile as any);
        if (storeResume) {
          router.replace(storeResume as any);
          return;
        }

        // Same backfill the boot resolver runs: an account finished under the
        // old rules would otherwise be told to "complete onboarding" on every
        // sign-in, with nowhere to actually complete it.
        const healed = (await healOnboardingFlags(profile as any, user)) ?? profile;

        // Single source of truth — same check the app boot resolver uses, so a
        // freshly-onboarded closet user is never bounced back into the wizard.
        if (!isOnboardingComplete(healed as any)) {
          // Show "Complete Your Profile" modal
          const nextStep = Math.min(
            6,
            Math.max(2, ((healed as any).signup_step ?? 1) + 1),
          );
          setNextSignupStep(nextStep);
          setShowCompleteProfileModal(true);

          return;
        }

        await startTour();
        navigation.dispatch(
          CommonActions.reset({ index: 0, routes: [{ name: "(tabs)" }] }),
        );
        // Resume a gated action the user came from (e.g. Buy Now → checkout).
        const returnTo = await consumeReturnTo();
        if (returnTo) router.push(returnTo as any);
      }
    } catch (error) {
      console.error("[SignIn] Error checking signup status:", error);
      await startTour();
      navigation.dispatch(
        CommonActions.reset({ index: 0, routes: [{ name: "(tabs)" }] }),
      );
    }
  };

  return (
    <BrandHeaderLayout>
      <View className="px-hero pt-6 flex-1">
        {/* ── Headline ───────────────────────────────────────── */}
        <Typography variation="display" className="text-ink" style={TITLE}>
          {fromGuest ? "Sign in to continue" : "Welcome back"}
        </Typography>
        <Typography variation="body" className="text-ink-soft mt-2">
          {fromGuest
            ? "Sign in and we'll take you straight back to where you were."
            : "Sign in to your closet — your saves, orders, and coins are waiting."}
        </Typography>

        {/* ── Email + password ───────────────────────────────── */}
        <View className="mt-7">
          <LoginForm onLoginSuccess={handleLoginSuccess} />
        </View>

        {/* OAuth errors surface here; the form owns its own error slot. */}
        {oauthError ? (
          <View className="mt-4 rounded-2xl border border-status-error bg-status-error-bg p-3">
            <Typography variation="body-sm" className="text-status-error">
              {oauthError}
            </Typography>
          </View>
        ) : null}

        {/* ── OR divider ─────────────────────────────────────── */}
        <View className="flex-row items-center gap-3 my-7">
          <View className="flex-1 h-0.5 bg-line" />
          <Typography
            variation="body"
            className="text-ink-faint font-sans-semibold"
          >
            OR
          </Typography>
          <View className="flex-1 h-0.5 bg-line" />
        </View>

        {/* ── OAuth pair ─────────────────────────────────────── */}
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              label="Google"
              variant="secondary"
              className={OAUTH_BUTTON}
              textClassName="text-ink font-sans-medium"
              icon={
                <Image
                  source={require("@/assets/auth/signin/google.png")}
                  style={{ width: 20, height: 20 }}
                  resizeMode="contain"
                />
              }
              onPress={handleGoogleSignIn}
              disabled={oauthBusy}
              isLoading={googleLoading}
              testID="signin-google"
            />
          </View>

          {showApple && (
            <View className="flex-1">
              <Button
                label="Apple"
                variant="secondary"
                className={OAUTH_BUTTON}
                textClassName="text-ink font-sans-medium"
                icon={
                  <Image
                    source={require("@/assets/auth/signin/apple.png")}
                    style={{ width: 20, height: 20 }}
                    resizeMode="contain"
                  />
                }
                onPress={handleAppleSignIn}
                disabled={oauthBusy}
                isLoading={appleLoading}
                testID="signin-apple"
              />
            </View>
          )}
        </View>

        {/* ── Footer: the two ways out ───────────────────────── */}
        <View className="pt-8 gap-4">
          <Pressable
            className="flex-row items-center justify-center gap-1"
            onPress={() => router.push("/(auth)/signup")}
            accessibilityRole="link"
            testID="signin-create-account"
          >
            <Typography variation="body" className="text-ink-soft">
              New to Thriftverse?
            </Typography>
            <Typography
              variation="body"
              className="text-caramel font-sans-bold"
            >
              Create account
            </Typography>
          </Pressable>
        </View>

        <View className="mt-auto gap-4">
          {/* The store pitch, not the closet wizard: a store owner signs up as
              a store from the first screen rather than creating a closet and
              upgrading later. Same destination as the Welcome screen's link. */}
          <Pressable
            className="flex-row items-center justify-center gap-1 "
            onPress={() => router.push("/open-store")}
            accessibilityRole="link"
            testID="signin-open-store"
          >
            <Typography variation="body" className="text-ink-soft">
              Join as a Store Owner?
            </Typography>
            <Typography
              variation="body"
              className="text-caramel font-sans-bold"
            >
              Open a Store
            </Typography>
            <ArrowRightIcon size={16} color={colors.caramel} />
          </Pressable>
        </View>
      </View>

      <CompleteYourProfileModal
        visible={showCompleteProfileModal}
        nextStep={nextSignupStep}
        onClose={() => setShowCompleteProfileModal(false)}
      />
    </BrandHeaderLayout>
  );
}
