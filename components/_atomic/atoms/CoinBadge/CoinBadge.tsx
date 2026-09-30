import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { CoinBadgeProps } from "./CoinBadge.types";

/** Gold Thrift Coin disc with the "TC" mark (design system: gold, always ink on top). */
export function CoinBadge({ size = 18, style }: CoinBadgeProps) {
  // The mark is decoration inside the disc, so it scales with it rather than
  // following the type ramp.
  const fontSize = Math.round(size * 0.45);

  return (
    <View style={[styles.coin, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <Typography variation="caption" style={[styles.mark, { fontSize, lineHeight: Math.ceil(fontSize * 1.25) }]}>
        TC
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  coin: {
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  mark: {
    fontFamily: fonts.extrabold,
    color: colors.ink,
  },
});
