import { alpha, colors } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { LineIcon } from "../LineIcon";
import type { RingMarkProps } from "./RingMark.types";

/**
 * An icon in a canvas circle inside a dashed amber ring — the Flow 00 mark,
 * used where the app asks something of the user (sign in, set up). Static:
 * it sits on tab screens people pass through many times a day.
 */
export function RingMark({ icon, size = 96 }: RingMarkProps) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]} accessibilityElementsHidden>
      <View style={[styles.ring, { borderRadius: size }]} />
      <LineIcon name={icon} size={Math.round(size * 0.4)} color={colors.ink} strokeWidth={2} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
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
