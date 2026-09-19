import { LineIcon, StatusBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { PayoutRowProps } from "./PayoutRow.types";

/**
 * A withdrawal inside a ListGroup — OrderHistoryRow's shape with a glyph where
 * the photo would be. Styling lives on the inner View: NativeWind drops a
 * Pressable style function.
 */
export function PayoutRow({ icon = "wallet", title, meta, amount, badge, onPress }: PayoutRowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${meta}, ${amount}, ${badge.label}`}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <View style={styles.disc}>
            <LineIcon name={icon} size={iconSizes.md} color={colors.ink} />
          </View>
          <View style={styles.copy}>
            {/* h5 = 15/21 · caption = 12/16 */}
            <Typography variation="h5" style={styles.title} numberOfLines={1}>
              {title}
            </Typography>
            <Typography variation="caption" style={styles.meta} numberOfLines={1}>
              {meta}
            </Typography>
          </View>
          <View style={styles.right}>
            <Typography variation="h5" style={styles.amount}>
              {amount}
            </Typography>
            <StatusBadge label={badge.label} tone={badge.tone} style={styles.badge} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  disc: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
  right: { alignItems: "flex-end", gap: 4 },
  amount: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  badge: { alignSelf: "flex-end" },
});
