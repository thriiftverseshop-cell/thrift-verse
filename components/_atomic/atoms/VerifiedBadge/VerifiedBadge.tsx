import { colors } from "@/constants/tokens";
import React from "react";
import { View } from "react-native";
import { LineIcon } from "../LineIcon";
import type { VerifiedBadgeProps } from "./VerifiedBadge.types";

/** Verified store tick — design system: amber circle + white check. */
export function VerifiedBadge({ size = 16 }: VerifiedBadgeProps) {
  return (
    <View
      accessibilityLabel="Verified"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.amber,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <LineIcon name="check" size={Math.round(size * 0.62)} color={colors.white} strokeWidth={3} />
    </View>
  );
}
