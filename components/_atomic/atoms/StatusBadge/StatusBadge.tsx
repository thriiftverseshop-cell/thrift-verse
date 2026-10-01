import { Typography } from "@/components/ui/Typography";
import { colors, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { StatusBadgeProps, StatusTone } from "./StatusBadge.types";

const TONES: Record<StatusTone, { background: string; color: string }> = {
  info: { background: colors.infoFill, color: colors.info },
  success: { background: colors.successFill, color: colors.success },
  warning: { background: colors.warningFill, color: colors.warningText },
  error: { background: colors.errorFill, color: colors.errorText },
  neutral: { background: colors.canvasSunk, color: colors.inkSoft },
  // Solid, so a "-55%" holds up over any product photo.
  deal: { background: colors.deal, color: colors.white },
};

/** Small caps status pill — SHIPPED, DELIVERED, SHIP BY SUN, PAID OUT. */
export function StatusBadge({ label, tone, style }: StatusBadgeProps) {
  const palette = TONES[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.background }, style]}>
      {/* overline = 11/14 bold caps */}
      <Typography variation="overline" style={{ color: palette.color }} numberOfLines={1}>
        {label}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    minHeight: 24,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
});
