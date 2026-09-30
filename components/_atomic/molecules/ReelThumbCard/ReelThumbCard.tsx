import { PlayBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelThumbCardProps } from "./ReelThumbCard.types";

/** Portrait thumbnail size (mock 104 × 150 × ~1.2). */
export const REEL_THUMB_WIDTH = 125;
export const REEL_THUMB_HEIGHT = 180;

/**
 * Vertical video thumbnail: play badge top-right, tagged item's price bottom-left.
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function ReelThumbCard({ thumbnailUri, price, onPress, accessibilityLabel }: ReelThumbCardProps) {
  const priceLabel = price !== undefined ? formatRupees(price) : undefined;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (priceLabel ? `Watch reel, ${priceLabel}` : "Watch reel")}
    >
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <Image source={{ uri: thumbnailUri }} style={styles.image} contentFit="cover" transition={150} />
          <PlayBadge style={styles.play} />
          {priceLabel ? (
            <View style={styles.priceChip}>
              {/* caption = 12/16, raised to extrabold like other prices */}
              <Typography variation="caption" style={styles.priceText} numberOfLines={1}>
                {priceLabel}
              </Typography>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: REEL_THUMB_WIDTH,
    height: REEL_THUMB_HEIGHT,
    borderRadius: radius.img,
    overflow: "hidden",
    backgroundColor: colors.inkDeep,
  },
  pressed: {
    opacity: 0.85,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  play: {
    position: "absolute",
    top: 10,
    right: 10,
  },
  priceChip: {
    position: "absolute",
    left: 10,
    bottom: 10,
    maxWidth: "80%",
    backgroundColor: alpha(colors.white, 0.94),
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  priceText: {
    fontFamily: fonts.extrabold,
    color: colors.ink,
  },
});
