import {
  ArrowRightIcon,
  ChartBarFillIcon,
  ClockIcon,
  CreditCardIcon,
  GridIcon,
} from "@/components/icons";
import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import {
  OPEN_STORE_ESTIMATE,
  OPEN_STORE_FIRST_STEP,
  OPEN_STORE_TOTAL_STEPS,
} from "@/constants/open-store";
import { colors, fonts } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { markOnboardingStarted } from "@/lib/analytics/onboarding";
import { resolveOpenStoreResume } from "@/lib/open-store";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { View } from "react-native";

/**
 * One-off hero scale for the open-store intro, measured off the approved mock
 * (40/44). The app-wide `display` token stays 36/42 — this headline sits on an
 * otherwise empty screen and carries it.
 */
const HERO_TITLE = {
  fontSize: 40,
  lineHeight: 44,
  fontFamily: fonts.extrabold,
} as const;

const ICON_TILE = 44;

interface Benefit {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}

const BENEFITS: Benefit[] = [
  {
    icon: <GridIcon size={20} color={colors.ink} />,
    title: "Unlimited listings, your storefront",
    subtitle: "A public store page with your name, bio, and every product.",
  },
  {
    icon: <ChartBarFillIcon width={20} height={20} color={colors.ink} />,
    title: "Orders, analytics, Reels performance",
    subtitle: "Revenue, pending actions, and what's selling — in one dashboard.",
  },
  {
    icon: <CreditCardIcon width={20} height={20} color={colors.ink} />,
    title: "Payouts to your eSewa",
    subtitle: "Withdraw earnings any time. NCM delivery handled for you.",
  },
];

/**
 * Open Store — step 1: the pitch.
 *
 * Deliberately not a form. A closet seller lands here from the Add Product gate
 * (or the dashboard banner) and needs to know what they get and what it costs
 * them in time before they start typing. The closing line matters as much as
 * the pitch: nothing about their existing closet changes, so backing out here
 * is free.
 */
export default function OpenStoreIntroScreen() {
  const router = useRouter();
  const profile = useAppSelector((state) => state.profile.profile);

  // "Saved as you go" has to survive leaving the app, so a half-finished store
  // resumes where it stopped rather than restarting at an account form whose
  // account already exists. Async because progress before email verification
  // lives in the draft, not the profile.
  const [resumeRoute, setResumeRoute] = useState<string | null>(null);

  useEffect(() => {
    track(Events.STORE_OPEN_STARTED, { seller_type: "store" });
    void markOnboardingStarted("seller");
  }, []);

  useEffect(() => {
    let cancelled = false;
    resolveOpenStoreResume(profile).then((route) => {
      if (!cancelled) setResumeRoute(route);
    });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  // Entry point of the flow, and reachable with an empty stack (a deep link, or
  // a resume after the app was killed) — `back()` would be a no-op there and
  // trap the visitor on the pitch. Welcome, not home: this flow starts signed
  // out, so there may be no session behind it.
  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(auth)/welcome");
    }
  };

  return (
    <BrandHeaderLayout
      logoSize="sm"
      onBack={handleBack}
      contentStyle={{ paddingHorizontal: 0 }}
    >
      <View className="flex-1 px-hero pt-6">
        <Typography variation="display" className="text-ink" style={HERO_TITLE}>
          Start selling{"\n"}on Thriftverse
        </Typography>

        <Typography
          variation="body"
          className="text-ink-soft mt-4"
        >
          Your own storefront, orders, and payouts — everything your business
          needs in one place.
        </Typography>

        {/* Benefits — hairline-separated rows, no card. Depth is borders and
            spacing in v2.1, and a bordered card here would compete with the
            headline. */}
        <View className="mt-8 border-b border-line">
          {BENEFITS.map((benefit) => (
            <View
              key={benefit.title}
              className="flex-row items-start py-5 border-t border-line"
            >
              <View
                className="items-center justify-center bg-canvas mr-4"
                style={{
                  width: ICON_TILE,
                  height: ICON_TILE,
                  borderRadius: ICON_TILE / 2,
                }}
              >
                {benefit.icon}
              </View>
              <View className="flex-1">
                <Typography variation="h4" className="text-ink">
                  {benefit.title}
                </Typography>
                <Typography
                  variation="body-sm"
                  className="text-ink-soft font-sans-regular mt-1"
                >
                  {benefit.subtitle}
                </Typography>
              </View>
            </View>
          ))}
        </View>

        {/* Time promise — the single biggest objection to a setup flow. */}
        <View className="flex-row items-center self-start bg-canvas rounded-full pl-4 pr-5 py-3 mt-6">
          <ClockIcon size={16} color={colors.inkSoft} />
          <Typography variation="body-sm" className="text-ink-soft ml-2">
            {OPEN_STORE_TOTAL_STEPS} short steps — {OPEN_STORE_ESTIMATE}
          </Typography>
        </View>

        <View className="mt-8">
          <Button
            label={resumeRoute ? "Continue setup" : "Start setup"}
            size="hero"
            icon={<ArrowRightIcon size={20} color={colors.white} />}
            iconPosition="right"
            onPress={() =>
              router.push((resumeRoute ?? OPEN_STORE_FIRST_STEP) as never)
            }
            testID="open-store-start-setup"
          />
        </View>

        <Typography
          variation="body-sm"
          className="text-ink-faint text-center font-sans-regular mt-5 mb-2"
        >
          Your closet stays exactly as it is.
        </Typography>
      </View>
    </BrandHeaderLayout>
  );
}
