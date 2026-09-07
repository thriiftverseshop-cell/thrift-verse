import { Typography } from "@/components/ui/Typography/Typography";
import React from "react";

interface OpenStoreStepCounterProps {
  /** 1-based position in the store-signup flow. */
  step: number;
  total: number;
}

/**
 * "3 / 5" in the header's right slot on every store-signup step.
 *
 * A counter rather than a bar: the flow is short, and a number tells the user
 * how much is LEFT — which is the question a five-form signup actually raises.
 * It lives in BrandHeaderLayout's reserved right slot so the wordmark stays
 * optically centred.
 */
export function OpenStoreStepCounter({
  step,
  total,
}: OpenStoreStepCounterProps) {
  return (
    <Typography
      variation="body-sm"
      className="text-ink-faint font-sans-bold"
      accessibilityLabel={`Step ${step} of ${total}`}
      allowFontScaling={false}
    >
      {step} / {total}
    </Typography>
  );
}

export default OpenStoreStepCounter;
