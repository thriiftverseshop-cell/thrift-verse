import { LineIcon } from "@/components/_atomic/atoms";
import { alpha, colors, controlHeights, iconSizes, shadows } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CircleIconButtonProps } from "./CircleIconButton.types";

/**
 * Quiet canvas disc with a line icon and an optional amber attention dot.
 * ui/IconButton is styled for the auth/onboarding back buttons and has no dot,
 * so header actions that need a status indicator use this instead.
 *
 * Styling lives on the inner View: NativeWind wraps Pressable and drops a
 * `style={({ pressed }) => …}` function, so the pressed state comes from the
 * children render function instead.
 */
export function CircleIconButton({
  icon,
  onPress,
  accessibilityLabel,
  showDot = false,
  size = controlHeights.iconButton,
  variant = "canvas",
}: CircleIconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={Math.max(0, (44 - size) / 2)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.disc,
            { width: size, height: size, borderRadius: size / 2 },
            variant === "overlay" && styles.overlay,
            pressed && styles.pressed,
          ]}
        >
          <LineIcon name={icon} size={iconSizes.md} color={colors.ink} strokeWidth={1.8} />
          {showDot ? <View style={styles.dot} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disc: {
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  overlay: {
    backgroundColor: alpha(colors.white, 0.94),
    boxShadow: shadows.L1,
  },
  pressed: {
    backgroundColor: colors.canvasSunk,
  },
  dot: {
    position: "absolute",
    top: 11,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.amber,
    borderWidth: 1.5,
    borderColor: colors.white,
  },
});
