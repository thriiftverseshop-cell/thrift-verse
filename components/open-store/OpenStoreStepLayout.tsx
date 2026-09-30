import { InfoBox } from "@/components/atoms/InfoBox";
import { BrandHeaderLayout } from "@/components/layouts";
import { OpenStoreStepCounter } from "@/components/open-store/OpenStoreStepCounter";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { OPEN_STORE_TOTAL_STEPS } from "@/constants/open-store";
import { alpha, colors, fonts } from "@/constants/tokens";
import React from "react";
import { View } from "react-native";

/**
 * Headline scale shared by every store-signup step — one notch below the
 * intro's 40/44 hero, so the pitch stays the loudest screen in the flow.
 */
const STEP_TITLE = {
  fontSize: 30,
  lineHeight: 36,
  fontFamily: fonts.extrabold,
} as const;

interface OpenStoreStepLayoutProps {
  /** 1-based position; drives the header counter. */
  step: number;
  /** False when an existing store is finishing setup — there's no "3 / 5" to count. */
  showCounter?: boolean;
  title: string;
  subtitle?: string;
  /** Small pill above the headline — used by the optional verification step. */
  eyebrow?: string;
  onBack: () => void;
  onContinue: () => void;
  ctaLabel?: string;
  ctaDisabled?: boolean;
  loading?: boolean;
  /** Blocking, screen-level error. Field errors belong on the fields. */
  error?: string | null;
  /** Slot directly under the CTA — a referral link, a skip action. */
  below?: React.ReactNode;
  /** Quiet reassurance line at the very bottom. */
  footnote?: string;
  children: React.ReactNode;
}

/**
 * Scaffold for store-signup steps 1–5. Every step is counter + headline +
 * fields + one primary action, so the shape lives here once: a step that only
 * differs by its fields should not also re-decide its spacing, its CTA size, or
 * where its error banner sits.
 *
 * The CTA scrolls with the content rather than docking to the bottom. Step 3
 * is a nine-field form — a docked bar would sit on top of the fields it is
 * meant to submit whenever the keyboard is up.
 */
export function OpenStoreStepLayout({
  step,
  showCounter = true,
  title,
  subtitle,
  eyebrow,
  onBack,
  onContinue,
  ctaLabel = "Continue",
  ctaDisabled = false,
  loading = false,
  error,
  below,
  footnote,
  children,
}: OpenStoreStepLayoutProps) {
  return (
    <BrandHeaderLayout
      logoSize="sm"
      onBack={onBack}
      headerRight={
        showCounter ? (
          <OpenStoreStepCounter step={step} total={OPEN_STORE_TOTAL_STEPS} />
        ) : undefined
      }
      contentStyle={{ paddingHorizontal: 0 }}
    >
      <View className="flex-1 px-hero pt-6">
        {eyebrow ? (
          <View
            className="self-start rounded-full px-4 py-2 mb-4"
            style={{ backgroundColor: alpha(colors.amber, 0.16) }}
          >
            <Typography variation="overline" style={{ color: colors.caramel }}>
              {eyebrow}
            </Typography>
          </View>
        ) : null}

        <Typography variation="display" className="text-ink" style={STEP_TITLE}>
          {title}
        </Typography>
        {subtitle ? (
          <Typography variation="body" className="text-ink-soft mt-2">
            {subtitle}
          </Typography>
        ) : null}

        {error ? (
          <View className="mt-5">
            <InfoBox type="error" message={error} />
          </View>
        ) : null}

        <View className="mt-6 gap-4">{children}</View>

        <View className="mt-8">
          <Button
            label={ctaLabel}
            size="hero"
            isLoading={loading}
            disabled={ctaDisabled}
            onPress={onContinue}
            testID={`open-store-step-${step}-continue`}
          />
        </View>

        {below ? <View className="mt-5 items-center">{below}</View> : null}

        {footnote ? (
          <Typography
            variation="body-sm"
            className="text-ink-faint text-center font-sans-regular mt-6 mb-2"
          >
            {footnote}
          </Typography>
        ) : null}
      </View>
    </BrandHeaderLayout>
  );
}

export default OpenStoreStepLayout;
