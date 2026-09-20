import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { StudioPillProps } from "./StudioPill.types";

/**
 * The way from the Reels tab to your own numbers, over the video: a frosted
 * pill, quiet enough not to compete with the reel behind it. Styling lives on
 * the inner View: NativeWind drops a Pressable style function.
 */
export function StudioPill({ onPress }: StudioPillProps) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel="Reel studio">
      {({ pressed }) => (
        <View style={[styles.pill, pressed && styles.pressed]}>
          <LineIcon name="chart" size={iconSizes.sm} color={colors.white} strokeWidth={2} />
          {/* caption = 12/16 */}
          <Typography variation="caption" style={styles.label}>
            Studio
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.24),
    backgroundColor: alpha(colors.ink, 0.45),
  },
  pressed: { backgroundColor: alpha(colors.ink, 0.65) },
  label: { fontFamily: fonts.bold, color: colors.white },
});
