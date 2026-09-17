import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OutlinePillButton } from "../OutlinePillButton";
import type { ActionDockProps } from "./ActionDock.types";

/**
 * The screen's one primary action, pinned to the bottom above the safe area,
 * with an optional running total and a quiet second action.
 */
export function ActionDock({ label, onPress, loading = false, disabled = false, totalLabel, total, secondaryLabel, onSecondary }: ActionDockProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      {total ? (
        <View style={styles.totalRow}>
          {/* body-sm = 15/21 · h2 = 20/26 */}
          <Typography variation="body-sm" style={styles.totalLabel}>
            {totalLabel}
          </Typography>
          <Typography variation="h2" style={styles.total}>
            {total}
          </Typography>
        </View>
      ) : null}
      <Button label={label} onPress={onPress} isLoading={loading} disabled={disabled} noShadow />
      {secondaryLabel && onSecondary ? <OutlinePillButton label={secondaryLabel} onPress={onSecondary} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  totalLabel: { color: colors.inkSoft },
  total: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
});
