import { ThumbStack } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { LineItemRowProps } from "./LineItemRow.types";

/**
 * What's being bought: photo, title, "Qty 2 · @rimathrift", and the amount.
 * "summary" is the tinted card pinned at the top of checkout; "plain" sits
 * inside another card (review, receipt).
 */
export function LineItemRow({ thumb, title, meta, amount, variant = "plain" }: LineItemRowProps) {
  return (
    <View style={[styles.row, variant === "summary" && styles.summary]} accessible accessibilityLabel={`${title}, ${meta}, ${amount}`}>
      <ThumbStack uris={thumb ? [thumb] : []} size={52} />
      <View style={styles.copy}>
        {/* h5 = 15/21 · caption = 12/16 */}
        <Typography variation="h5" style={styles.title} numberOfLines={2}>
          {title}
        </Typography>
        <Typography variation="caption" style={styles.meta} numberOfLines={1}>
          {meta}
        </Typography>
      </View>
      <Typography variation="h5" style={styles.amount}>
        {amount}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  summary: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
  amount: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
});
