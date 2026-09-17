import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BuyDockBarProps } from "./BuyDockBar.types";

/**
 * Docked buy bar: "2 × Rs 1,500 / Rs 3,000" mirroring the quantity live, and
 * Buy now. Out of stock keeps the same bar with a disabled button, so the
 * layout never jumps.
 */
export function BuyDockBar({ unitPrice, quantity, available, freeDelivery, onBuy }: BuyDockBarProps) {
  const insets = useSafeAreaInsets();
  const caption = quantity > 1 ? `${quantity} × ${formatRupees(unitPrice)}` : "Total";

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      {freeDelivery ? (
        <Typography variation="caption" style={styles.free}>
          Free delivery on this order
        </Typography>
      ) : null}
      <View style={styles.row}>
        <View style={styles.total}>
          {/* caption = 12/16 · h2 = 20/26 */}
          <Typography variation="caption" style={styles.caption}>
            {caption}
          </Typography>
          <Typography variation="h2" style={styles.amount}>
            {formatRupees(unitPrice * quantity)}
          </Typography>
        </View>
        <View style={styles.action}>
          <Button label={available ? "Buy now" : "Out of stock"} onPress={onBuy} disabled={!available} noShadow />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    gap: 6,
    paddingTop: 12,
    paddingHorizontal: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  free: { fontFamily: fonts.bold, color: colors.success },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  total: { flex: 1 },
  caption: { color: colors.inkFaint },
  amount: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  action: { flex: 1.2 },
});
