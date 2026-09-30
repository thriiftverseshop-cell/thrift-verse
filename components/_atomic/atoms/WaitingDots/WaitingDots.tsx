import { colors } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { type CSSAnimationProperties, useReducedMotion } from "react-native-reanimated";

const DOT = 8;

const pulse = (delay: number): CSSAnimationProperties<ViewStyle> => ({
  animationName: {
    from: { opacity: 0.35, transform: [{ scale: 0.85 }] },
    to: { opacity: 1, transform: [{ scale: 1 }] },
  },
  animationDuration: "600ms",
  animationDelay: `${delay}ms`,
  animationIterationCount: "infinite",
  animationDirection: "alternate",
  animationTimingFunction: "ease-in-out",
});

/** Three dots breathing in turn while we wait on another app. Static under reduced motion. */
export function WaitingDots() {
  const reduced = useReducedMotion();

  return (
    <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel="Waiting">
      {[0, 1, 2].map((i) => (
        <Animated.View key={i} style={[styles.dot, i === 1 && styles.middle, !reduced && pulse(i * 200)]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.lineStrong },
  middle: { backgroundColor: colors.amber },
});
