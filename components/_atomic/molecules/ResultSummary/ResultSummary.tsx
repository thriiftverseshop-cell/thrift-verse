import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ResultSummaryProps } from "./ResultSummary.types";

/** Result count line with an optional caramel action on the right. */
export function ResultSummary({ text, actionLabel, actionIcon, onAction }: ResultSummaryProps) {
  return (
    <View style={styles.row}>
      {/* caption = 12/16 · label = 13/18 */}
      <Typography variation="caption" style={styles.text} numberOfLines={1}>
        {text}
      </Typography>
      {actionLabel ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" style={styles.action}>
          {actionIcon ? <LineIcon name={actionIcon} size={iconSizes.sm} color={colors.caramel} strokeWidth={2} /> : null}
          <Typography variation="label" style={styles.actionText}>
            {actionLabel}
          </Typography>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
  },
  text: { flexShrink: 1, color: colors.inkFaint },
  action: { flexDirection: "row", alignItems: "center", gap: 5 },
  actionText: { fontFamily: fonts.extrabold, color: colors.caramel },
});
