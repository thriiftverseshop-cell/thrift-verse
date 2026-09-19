import { BackTopBar } from "@/components/_atomic/molecules";
import {
  CashIcon,
  ForwardIcon,
  LinkIcon,
  StoreIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

interface SellerSetupGateProps {
  /** Optional override headline. */
  title?: string;
  /** Optional override supporting line. */
  description?: string;
  /** Shows a back disc — for screens opened without a tab bar. */
  onBack?: () => void;
}

interface SetupStep {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}

const CARD_SHADOW = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 16,
  elevation: 4,
} as const;

/**
 * Full-screen prompt shown in place of a seller-only screen (e.g. Add Product)
 * when a signed-in user has NOT completed seller onboarding — typically a
 * "closet" (buy & sell personal items) user who finished account onboarding
 * without setting up selling. Routes into the deferred seller-setup flow
 * (signup steps 4 → 5 reused via ?mode=seller-setup).
 */
export function SellerSetupGate({
  title,
  description,
  onBack,
}: SellerSetupGateProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const steps: SetupStep[] = [
    {
      icon: <StoreIcon width={20} height={20} color={colors.amber} />,
      title: "Your store profile",
      subtitle: "Name, bio, and location",
    },
    {
      icon: <CashIcon width={20} height={20} color={colors.amber} />,
      title: "Get paid with eSewa",
      subtitle: "Add your payout QR code",
    },
    {
      icon: <LinkIcon width={20} height={20} color={colors.amber} />,
      title: "Your shareable store link",
      subtitle: "Start listing right away",
    },
  ];

  return (
    <View
      className="flex-1 bg-brand-off-white"
      style={onBack ? { paddingTop: insets.top } : undefined}
    >
      {onBack ? <BackTopBar title="" onBack={onBack} /> : null}
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 24,
          paddingVertical: 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View className="items-center mb-8">
          <View
            className="w-20 h-20 rounded-3xl items-center justify-center mb-5"
            style={{ backgroundColor: alpha(colors.amber, 0.14) }}
          >
            <StoreIcon width={34} height={34} color={colors.amber} />
          </View>
          <Typography
            variation="h2"
            className="text-brand-espresso text-center mb-2"
          >
            {title ?? "Start selling on Thriftverse"}
          </Typography>
          <Typography
            variation="body"
            className="text-slate-500 text-center"
            style={{ maxWidth: 320 }}
          >
            {description ??
              "Set up your seller profile to list items and get your own store link. It only takes a minute."}
          </Typography>
        </View>

        {/* What you'll set up */}
        <View
          className="bg-brand-surface rounded-3xl p-2 mb-8"
          style={CARD_SHADOW}
        >
          {steps.map((step, i) => (
            <View
              key={step.title}
              className={`flex-row items-center px-4 py-4 ${
                i < steps.length - 1 ? "border-b border-brand-beige" : ""
              }`}
            >
              <View
                className="w-11 h-11 rounded-2xl items-center justify-center mr-4"
                style={{ backgroundColor: alpha(colors.amber, 0.12) }}
              >
                {step.icon}
              </View>
              <View className="flex-1">
                <Typography
                  variation="label"
                  className="text-brand-espresso"
                  style={{ fontSize: 15 }}
                >
                  {step.title}
                </Typography>
                <Typography
                  variation="body-sm"
                  className="text-slate-500"
                  style={{ marginTop: 1 }}
                >
                  {step.subtitle}
                </Typography>
              </View>
            </View>
          ))}
        </View>

        {/* CTA */}
        <Button
          label="Set up selling"
          variant="primary"
          fullWidth
          iconPosition="right"
          icon={<ForwardIcon width={20} height={20} color={colors.white} />}
          onPress={() => router.push("/(auth)/signup-step4?mode=seller-setup")}
        />
        <Typography
          variation="caption"
          className="text-slate-400 text-center mt-4"
        >
          Buying isn’t affected — you can keep shopping anytime.
        </Typography>
      </ScrollView>
    </View>
  );
}
