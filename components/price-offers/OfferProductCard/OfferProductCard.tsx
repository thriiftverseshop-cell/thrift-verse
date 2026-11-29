import { LineIcon, StatusBadge, ThumbStack } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { OfferProductCardProps } from "./OfferProductCard.types";

/**
 * The item an offer is about, pinned over the thread: photo, title, list
 * price, whose turn it is and the time left. Tapping opens the item. Styling
 * lives on the inner View: NativeWind drops a Pressable style function.
 */
export function OfferProductCard({ image, title, listPrice, badge, timeLeft, onPress }: OfferProductCardProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${formatRupees(listPrice)}, ${badge.label}`}>
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <ThumbStack uris={image ? [image] : []} size={56} />
          <View style={styles.copy}>
            {/* h5 = 15/21 · body-sm = 14/20 */}
            <Typography variation="h5" style={styles.title} numberOfLines={1}>
              {title}
            </Typography>
            <Typography variation="body-sm" style={styles.price}>
              Listed at {formatRupees(listPrice)}
            </Typography>
            <View style={styles.statusRow}>
              <StatusBadge label={badge.label} tone={badge.tone} />
              {timeLeft ? (
                <View style={styles.clock}>
                  <LineIcon name="clock" size={iconSizes.sm} color={colors.inkFaint} />
                  <Typography variation="caption" style={styles.clockText}>
                    {timeLeft} left
                  </Typography>
                </View>
              ) : null}
            </View>
          </View>
          <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.inkFaint} strokeWidth={2} />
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
    padding: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  price: { color: colors.inkSoft, fontVariant: ["tabular-nums"] },
  statusRow: { marginTop: 4, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  clock: { flexDirection: "row", alignItems: "center", gap: 4 },
  clockText: { color: colors.inkFaint, fontVariant: ["tabular-nums"] },
});
