import { LineIcon } from "@/components/_atomic/atoms";
import { alpha, colors } from "@/constants/tokens";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

const HEART_SIZE = 92;
/** How long one heart lives; the parent drops it from state after this. */
export const LIKE_HEART_MS = 900;

/**
 * The double-tap heart (TikTok): lands where the finger did, tilted a little,
 * pops in, holds, then floats up and fades. Every double tap spawns its own.
 */
export function LikeHeart({ x, y, tilt }: { x: number; y: number; tilt: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(withTiming(1, { duration: LIKE_HEART_MS, easing: Easing.linear }));
  }, [progress]);

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, [0, 0.08, 0.6, 1], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(p, [0.6, 1], [0, -80], Extrapolation.CLAMP) },
        { rotate: `${tilt}deg` },
        { scale: interpolate(p, [0, 0.14, 0.24, 0.6, 1], [1.7, 0.9, 1, 1, 1.35], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.heart, { left: x - HEART_SIZE / 2, top: y - HEART_SIZE / 2 }, style]}
    >
      <LineIcon name="heart" size={HEART_SIZE} color={colors.white} fill={colors.white} />
    </Animated.View>
  );
}

/**
 * The tap-for-sound badge (Instagram): a round speaker in the middle of the
 * video that shows the new state for a moment and fades. `opacity` is driven
 * by the parent so each tap restarts it.
 */
export function SoundBadge({ muted, opacity }: { muted: boolean; opacity: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: interpolate(opacity.get(), [0, 1], [0.85, 1]) }],
  }));

  return (
    <View style={styles.soundWrap} pointerEvents="none">
      <Animated.View style={[styles.soundDisc, style]}>
        <LineIcon name={muted ? "mute" : "sound"} size={28} color={colors.white} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  heart: {
    position: "absolute",
    width: HEART_SIZE,
    height: HEART_SIZE,
    zIndex: 5,
    shadowColor: colors.ink,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  soundWrap: { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", zIndex: 5 },
  soundDisc: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: alpha(colors.ink, 0.5),
    alignItems: "center",
    justifyContent: "center",
  },
});
