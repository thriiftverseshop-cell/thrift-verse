import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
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

const PAUSED_IN = FadeIn.duration(140).reduceMotion(ReduceMotion.System);
const PAUSED_OUT = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

/**
 * What a paused reel shows (TikTok): a play button in the middle and, under
 * it, the sound switch — the one place to change it now that a tap pauses.
 * The play disc lets touches through, so a tap anywhere resumes; only the
 * sound pill takes its own.
 */
export function PausedOverlay({ muted, onToggleMute }: { muted: boolean; onToggleMute: () => void }) {
  return (
    <Animated.View entering={PAUSED_IN} exiting={PAUSED_OUT} style={styles.pausedWrap} pointerEvents="box-none">
      <View style={styles.playDisc} pointerEvents="none">
        <LineIcon name="play" size={30} color={colors.white} fill={colors.white} />
      </View>
      <Pressable
        onPress={onToggleMute}
        accessibilityRole="button"
        accessibilityLabel={muted ? "Turn sound on" : "Mute"}
        hitSlop={8}
      >
        {({ pressed }) => (
          <View style={[styles.soundPill, pressed && styles.soundPillPressed]}>
            <LineIcon name={muted ? "mute" : "sound"} size={18} color={colors.white} />
            <Typography variation="caption" style={styles.soundText}>
              {muted ? "Unmute" : "Mute"}
            </Typography>
          </View>
        )}
      </Pressable>
    </Animated.View>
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
  pausedWrap: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    zIndex: 5,
  },
  playDisc: {
    width: 72,
    height: 72,
    borderRadius: 36,
    // Nudged right: a triangle's visual centre sits left of its box's.
    paddingLeft: 2,
    backgroundColor: alpha(colors.ink, 0.5),
    alignItems: "center",
    justifyContent: "center",
  },
  soundPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.ink, 0.55),
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.22),
  },
  soundPillPressed: { opacity: 0.7 },
  soundText: { color: colors.white, fontFamily: fonts.bold },
});
