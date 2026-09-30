import { alpha, colors } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { PlayBadgeProps } from "./PlayBadge.types";

/** Translucent dark disc with a white play triangle — marks a video thumbnail. */
export function PlayBadge({ size = 26, style }: PlayBadgeProps) {
  const glyph = Math.round(size * 0.44);

  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <Svg width={glyph} height={glyph} viewBox="0 0 24 24" style={styles.glyph}>
        <Path d="M7 4.5 20 12 7 19.5z" fill={colors.white} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    backgroundColor: alpha(colors.ink, 0.4),
    alignItems: "center",
    justifyContent: "center",
  },
  // The triangle's visual centre sits right of its box centre.
  glyph: {
    marginLeft: 1,
  },
});
