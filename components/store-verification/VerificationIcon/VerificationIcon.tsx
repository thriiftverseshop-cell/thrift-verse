import { LineIcon } from "@/components/_atomic/atoms";
import { alpha, colors } from "@/constants/tokens";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import type { VerificationIconProps } from "./VerificationIcon.types";
import { verificationTone } from "./verificationTones";

/**
 * The verification status as a white disc with its glyph — an ID card before
 * anything is sent, a document under review, a document that needs changes,
 * a ticked shield once verified. While in review a soft ring pulses out from
 * the disc so the wait reads as work in progress (it holds still under Reduce Motion).
 */
export function VerificationIcon({ status, size = 40 }: VerificationIconProps) {
  const tone = verificationTone(status);
  const reduceMotion = useReducedMotion();
  const pulses = status === "pending" && !reduceMotion;
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!pulses) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(pulse);
  }, [pulses, pulse]);

  const ring = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.5 }],
  }));

  const round = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={round} accessible={false}>
      {pulses ? <Animated.View style={[styles.fill, round, { backgroundColor: alpha(tone.accent, 0.35) }, ring]} /> : null}
      <View style={[styles.disc, round, { borderColor: tone.line }]}>
        <LineIcon name={tone.glyph} size={Math.round(size * 0.52)} color={tone.accent} strokeWidth={2} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", top: 0, left: 0 },
  disc: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    backgroundColor: colors.white,
  },
});
