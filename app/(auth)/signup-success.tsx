import { ArrowRightIcon } from "@/components/icons";
import CheckIcon from "@/components/icons/CheckIcon";
import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { colors } from "@/constants/tokens";
import { useTour } from "@/contexts/TourContext";
import { Events, track } from "@/lib/analytics/events";
import { finishOnboarding } from "@/lib/analytics/onboarding";
import { accountTypeFor } from "@/lib/analytics/session";
import { useAppSelector } from "@/store/hooks";
import { router } from "expo-router";
import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";

/** Diameter of the success mark, in px. Not a coin amount. */
const MARK_SIZE = 200;

const TITLE = { fontSize: 30, lineHeight: 38 } as const;

function DashedRing() {
  return (
    <Svg width={MARK_SIZE} height={MARK_SIZE} style={{ position: "absolute" }}>
      <Circle
        cx={MARK_SIZE / 2}
        cy={MARK_SIZE / 2}
        r={MARK_SIZE / 2 - 1}
        stroke={colors.amber}
        strokeWidth={1.5}
        strokeDasharray="5 7"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

export default function SignupSuccessScreen() {
  const { startTour } = useTour();
  const profile = useAppSelector((state) => state.profile.profile) as any;
  const provider = useAppSelector((state) => state.auth.user?.app_metadata?.provider) ?? "email";

  const handle = profile?.store_username;
  // The joining grant is admin-configured (thriftcoin_settings.onboarding_bonus)
  // and forced on insert by migration 029, so read what actually landed rather
  // than printing a number the backend may not agree with.
  const coins: number | null =
    typeof profile?.thriftcoin === "number" ? profile.thriftcoin : null;

  // Every signup path lands here only after auth_completed is saved, so this
  // screen is the one place onboarding is known to be done.
  // onboarding_completed (with how long signup took), sign_up (how), and
  // user_role_selected (what the new account is).
  useEffect(() => {
    const accountType = accountTypeFor({ signedIn: true, sellerType: profile?.seller_type });
    track(Events.SIGN_UP, { method: provider });
    track(Events.USER_ROLE_SELECTED, {
      role: accountType === "store" ? "seller" : "buyer",
      account_type: accountType,
      source: "signup",
    });
    void finishOnboarding("signup").then((seconds) =>
      track(Events.SIGNUP_COMPLETED, { method: provider, status: "completed", duration_sec: seconds }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartThrifting = async () => {
    await startTour();
    if (router.canDismiss()) router.dismissAll();
    router.replace("/(tabs)/home");
  };

  return (
    // No back chevron: the account exists and the email is confirmed, so there
    // is nothing behind this screen worth returning to.
    <BrandHeaderLayout logoSize="sm" showBackButton={false}>
      <View className="flex-1 px-hero pb-4">
        {/* Everything above the CTA sits centred in the space it is given. */}
        <View className="flex-1 items-center justify-center">
          {/* ── The mark ─────────────────────────────────────── */}
          <View
            className="items-center justify-center"
            style={{ width: MARK_SIZE, height: MARK_SIZE }}
          >
            <DashedRing />
            <View
              className="bg-canvas rounded-full items-center justify-center"
              style={{ width: MARK_SIZE - 44, height: MARK_SIZE - 44 }}
            >
              <CheckIcon width={56} height={56} color={colors.ink} />
            </View>
          </View>

          {/* ── Headline ─────────────────────────────────────── */}
          <Typography
            variation="display"
            className="text-ink text-center mt-8"
            style={TITLE}
          >
            Your closet is ready{handle ? "," : ""}
          </Typography>
          {handle ? (
            <Typography
              variation="display"
              className="text-caramel text-center"
              style={TITLE}
            >
              @{handle}
            </Typography>
          ) : null}

          <Typography
            variation="body"
            className="text-ink-soft text-center mt-3"
          >
            Save finds, follow closets, and check out in seconds — all under
            your handle.
          </Typography>

          {/* ── Joining bonus ────────────────────────────────── */}
          {coins ? (
            <View className="flex-row items-center gap-2 mt-6 px-4 py-3 rounded-full bg-brand-tan-wash border-[1.5px] border-brand-amber/40">
              <View className="w-6 h-6 rounded-full bg-brand-gold items-center justify-center">
                <Typography
                  variation="caption"
                  className="text-ink font-sans-bold"
                  allowFontScaling={false}
                >
                  TC
                </Typography>
              </View>
              <Typography variation="body" className="text-ink font-sans-bold">
                +{coins} Thrift Coins for joining
              </Typography>
            </View>
          ) : null}
        </View>

        {/* ── CTA ────────────────────────────────────────────── */}
        <Button
          label="Start thrifting"
          size="hero"
          icon={<ArrowRightIcon size={20} color={colors.white} />}
          iconPosition="right"
          onPress={handleStartThrifting}
          fullWidth
          testID="signup-success-start"
        />

        <View className="flex-row items-center justify-center gap-1 mt-4">
          <Typography variation="body-sm" className="text-ink-soft">
            You can set a photo and bio later in
          </Typography>
          <Typography
            variation="body-sm"
            className="text-caramel font-sans-bold"
          >
            Profile
          </Typography>
        </View>
      </View>
    </BrandHeaderLayout>
  );
}
