import { alpha, colors } from "@/constants/tokens";
import React from "react";
import { StyleSheet, type ViewStyle } from "react-native";
import Animated, { type CSSAnimationProperties, cubicBezier, useReducedMotion } from "react-native-reanimated";
import { LineIcon } from "../LineIcon";
import type { SuccessMarkProps } from "./SuccessMark.types";

// A rare, earned moment: settle in from 0.9 with a strong ease-out.
const SETTLE: CSSAnimationProperties<ViewStyle> = {
  animationName: {
    from: { opacity: 0, transform: [{ scale: 0.9 }] },
    to: { opacity: 1, transform: [{ scale: 1 }] },
  },
  animationDuration: "420ms",
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
  animationFillMode: "both",
};

/** Green tick in a mint circle inside a dashed amber ring — "Order placed!". */
export function SuccessMark({ size = 100 }: SuccessMarkProps) {
  const reduced = useReducedMotion();

  return (
    <Animated.View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, !reduced && SETTLE]}
      accessibilityRole="image"
      accessibilityLabel="Success"
    >
      <Animated.View style={[styles.ring, { borderRadius: size }]} />
      <LineIcon name="check" size={Math.round(size * 0.44)} color={colors.success} strokeWidth={2.4} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center", backgroundColor: colors.successFill },
  ring: {
    position: "absolute",
    top: -12,
    right: -12,
    bottom: -12,
    left: -12,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: alpha(colors.amber, 0.55),
  },
});
