import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { EarningsCardProps } from "./EarningsCard.types";

/**
 * The seller's earnings strip — what they can withdraw, what's still on hold,
 * and the way into Earnings. Quiet on purpose (canvas, one line). Sits at the
 * top of My Orders → Selling, and on Home for store accounts in Buyer view.
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function EarningsCard({ available, pending, onPress }: EarningsCardProps) {
  const detail = pending ? `${available} available · ${pending} pending` : `${available} available`;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Your earnings. ${detail}. Open earnings`}>
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <View style={styles.disc}>
            <LineIcon name="wallet" size={iconSizes.md} color={colors.ink} />
          </View>
          <View style={styles.copy}>
            {/* overline = 11/14 caps · h5 = 15/21 */}
            <Typography variation="overline" style={styles.label}>
              Your earnings
            </Typography>
            <Typography variation="h5" style={styles.detail} numberOfLines={1}>
              {detail}
            </Typography>
          </View>
          <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.inkFaint} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: spacing.gutter,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  pressed: { backgroundColor: colors.canvasSunk },
  disc: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  copy: { flex: 1, gap: 2 },
  label: { color: colors.inkFaint },
  detail: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
});
