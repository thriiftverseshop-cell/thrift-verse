import { AuthSheet } from "@/components/auth";
import { BrandHeaderLayout } from "@/components/layouts";
import { AccentUnderline } from "@/components/ui/AccentUnderline";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { colors, fonts } from "@/constants/tokens";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { setGuestMode } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { Events, track } from "@/lib/analytics/events";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { ArrowRightIcon } from "@/components/icons";
import { Wordmark } from "@/components/ui/Wordmark";

/**
 * One-off hero scale for THIS screen only — the app-wide `display` token stays
 * 36/42. Client asked welcome's headline up to 40, Bold (700) rather than the
 * ramp's ExtraBold.
 */
const HERO_TITLE = {
  fontSize: 44,
  lineHeight: 46,
  fontFamily: fonts.extrabold,
} as const;

export default function WelcomeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <BrandHeaderLayout logoSize="sm" showBackButton={false} wordmark={false}>
      <View className="items-center pt-6">
        <Wordmark size="md" />
      </View>
      <View className="flex-1 justify-center mt-2">
        {/* Collage-only export (852x789). Decorative — the headline below is
            real text again. */}
        <Image
          source={require("@/assets/auth/welcomecollage.png")}
          style={{
            width: 340,
            maxWidth: "100%",
            aspectRatio: 852 / 789,
            alignSelf: "center",
          }}
          contentFit="contain"
          accessibilityElementsHidden
        />
      </View>

      <View className="px-hero pt-4">
        <Typography variation="display" className="text-ink" style={HERO_TITLE}>
          Discover things
        </Typography>

        {/* "worth wearing" carries the accent + swash; the period does not */}
        <View className="flex-row items-end">
          <AccentUnderline textStyle={HERO_TITLE}>
            worth wearing
          </AccentUnderline>
          <Typography
            variation="display"
            className="text-ink"
            style={HERO_TITLE}
          >
            .
          </Typography>
        </View>

        <Typography
          variation="h2"
          className="text-ink-soft mt-3 font-sans-regular"
        >
          One-of-one finds from real closets across Nepal — thrifted, checked,
          and delivered to your door.
        </Typography>

        <View className="gap-4 mt-6">
          <Button
            label="Start thrifting"
            size="hero"
            icon={<ArrowRightIcon size={20} color={colors.white} />}
            iconPosition="right"
            onPress={() => {
              track(Events.WELCOME_START_THRIFTING);
              setAuthOpen(true);
            }}
            testID="welcome-start-thrifting"
          />
          <Button
            label="I already have an account"
            variant="secondary"
            className="flex-row items-center justify-center rounded-full h-control-hero bg-white border-[1.5px] border-line-strong active:opacity-80"
            textClassName="text-ink font-sans-medium"
            onPress={() => {
              track(Events.WELCOME_SIGN_IN);
              router.push("/(auth)/signin");
            }}
            testID="welcome-sign-in"
          />
        </View>
        <Pressable
          className="flex-row items-center justify-center mt-6 gap-1"
          onPress={() => {
            track(Events.WELCOME_OPEN_STORE);
            router.push("/open-store");
          }}
          testID="welcome-open-store"
          accessibilityRole="link"
        >
          <Typography
            variation="h3"
            className="text-ink-faint font-sans-regular"
          >
            Join as a Store Owner?
          </Typography>
          <Typography variation="h3" className="text-caramel font-sans-bold">
            Open a Store
          </Typography>
          <ArrowRightIcon size={18} color={colors.caramel} />
        </Pressable>
      </View>

      <AuthSheet
        visible={authOpen}
        onClose={() => setAuthOpen(false)}
        onEmail={() => {
          track(Events.WELCOME_EMAIL);
          setAuthOpen(false);
          router.push("/(auth)/signup");
        }}
        onGoogle={() => {
          track(Events.WELCOME_GOOGLE);
          setAuthOpen(false);
          router.push("/(auth)/signin");
        }}
        onApple={() => {
          track(Events.WELCOME_APPLE);
          setAuthOpen(false);
          router.push("/(auth)/signin");
        }}
        onGuest={() => {
          track(Events.WELCOME_GUEST);
          setAuthOpen(false);
          dispatch(setGuestMode(true));
          router.replace("/(tabs)/home");
        }}
      />
    </BrandHeaderLayout>
  );
}
