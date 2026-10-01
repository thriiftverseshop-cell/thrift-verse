import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius } from "@/constants/tokens";
import type { ListingStatus } from "@/lib/listing-status";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ListingStatusChipProps } from "./ListingStatusChip.types";

const TONES: Record<ListingStatus, { label: string; background: string; color: string }> = {
  active: { label: "Active", background: colors.successFill, color: colors.success },
  sold: { label: "Sold", background: alpha(colors.ink, 0.85), color: colors.white },
  review: { label: "In review", background: colors.warningFill, color: colors.warningText },
  rejected: { label: "Not approved", background: colors.errorFill, color: colors.errorText },
};

/** Listing state over a product photo — ACTIVE (green), SOLD (ink), IN REVIEW, NOT APPROVED. */
export function ListingStatusChip({ status, style }: ListingStatusChipProps) {
  const tone = TONES[status];

  return (
    <View style={[styles.chip, { backgroundColor: tone.background }, style]}>
      {/* overline = 11/14 bold caps */}
      <Typography variation="overline" style={{ color: tone.color }} numberOfLines={1}>
        {tone.label}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
});
