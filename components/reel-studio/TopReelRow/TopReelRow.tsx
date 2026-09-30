import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { TopReelRowProps } from "./TopReelRow.types";

/**
 * The reel that sold the most — item taps first, because that's the point of
 * a reel. Styling lives on the inner View: NativeWind drops a Pressable style
 * function.
 */
export function TopReelRow({ reel, onPress }: TopReelRowProps) {
  const meta = `${formatCount(reel.productTapCount)} item taps · ${formatCount(reel.viewCount)} views`;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Your top reel, ${meta}`}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <Image source={{ uri: reel.thumbnailUrl }} style={styles.thumb} contentFit="cover" transition={150} />
          <View style={styles.text}>
            {/* overline = 11/14 caps · h5 = 15/21 · caption = 12/16 */}
            <Typography variation="overline" style={styles.label}>
              Your top reel
            </Typography>
            <Typography variation="h5" style={styles.title} numberOfLines={1}>
              {reel.caption.trim() || reel.products[0]?.title || "Reel"}
            </Typography>
            <Typography variation="caption" style={styles.meta}>
              {meta}
            </Typography>
          </View>
          <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.inkFaint} strokeWidth={2} />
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
    padding: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  thumb: { width: 44, height: 58, borderRadius: 10, backgroundColor: colors.inkDeep },
  text: { flex: 1, minWidth: 0, gap: 1 },
  label: { color: colors.inkFaint },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkSoft, fontVariant: ["tabular-nums"] },
});
