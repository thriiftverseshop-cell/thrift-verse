import { alpha, colors, iconSizes, shadows } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LineIcon } from "../LineIcon";
import type { SaveHeartProps } from "./SaveHeart.types";

/**
 * Round heart over a product photo: white with an outline heart, amber with a
 * filled one once saved. It's its own tap target, so it sits inside a card
 * without opening the card. Styling lives on the inner View: NativeWind drops
 * a Pressable style function.
 */
export function SaveHeart({ saved, onPress, size = 34, style }: SaveHeartProps) {
  const heartColor = saved ? colors.white : colors.ink;
  const glyph = size >= 40 ? iconSizes.md : iconSizes.sm;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={style}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save"}
      accessibilityState={{ selected: saved }}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.disc,
            { width: size, height: size, borderRadius: size / 2 },
            saved && styles.saved,
            pressed && styles.pressed,
          ]}
        >
          <LineIcon name="heart" size={glyph} color={heartColor} fill={saved ? heartColor : "none"} strokeWidth={2} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disc: {
    backgroundColor: alpha(colors.white, 0.94),
    alignItems: "center",
    justifyContent: "center",
    boxShadow: shadows.L1,
  },
  saved: { backgroundColor: colors.amber },
  pressed: { transform: [{ scale: 0.92 }] },
});
