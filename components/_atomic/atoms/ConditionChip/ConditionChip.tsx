import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius } from "@/constants/tokens";
import { conditionChipLabel } from "@/lib/product-condition";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ConditionChipProps } from "./ConditionChip.types";

/** Small white condition label ("EXCELLENT", "NEW") that sits over a product photo. */
export function ConditionChip({ condition, style }: ConditionChipProps) {
  const label = conditionChipLabel(condition);
  if (!label) return null;

  return (
    <View style={[styles.chip, style]}>
      <Typography variation="overline" style={styles.text} numberOfLines={1}>
        {label}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: "flex-start",
    backgroundColor: alpha(colors.white, 0.94),
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  // overline = 11/14 bold caps — the smallest step on the type scale.
  text: {
    color: colors.ink,
  },
});
