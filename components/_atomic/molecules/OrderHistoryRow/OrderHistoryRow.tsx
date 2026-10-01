import { StatusBadge, ThumbStack } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { OrderHistoryRowProps } from "./OrderHistoryRow.types";

/**
 * A finished order inside a ListGroup — photo, title, "Delivered Aug 12 ·
 * @thriftktm", and the amount over its badge. Styling lives on the inner
 * View: NativeWind drops a Pressable style function.
 */
export function OrderHistoryRow({ thumb, title, meta, amount, amountTone = "ink", badge, onPress }: OrderHistoryRowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${meta}, ${amount}, ${badge.label}`}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <ThumbStack uris={thumb ? [thumb] : []} size={48} />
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
            <Typography variation="h5" style={[styles.amount, amountTone === "success" && styles.amountSuccess]}>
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
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
  right: { alignItems: "flex-end", gap: 4 },
  amount: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  amountSuccess: { color: colors.success },
  badge: { alignSelf: "flex-end" },
});
