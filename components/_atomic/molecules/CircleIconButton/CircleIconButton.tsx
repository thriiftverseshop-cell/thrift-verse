import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import {
  alpha,
  colors,
  controlHeights,
  fonts,
  iconSizes,
  shadows,
} from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CircleIconButtonProps } from "./CircleIconButton.types";

/**
 * Quiet canvas disc with a line icon and an optional attention dot, or a
 * number badge when `count` is above 0.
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
  count = 0,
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
            variant === "outline" && styles.outline,
            pressed && styles.pressed,
          ]}
        >
          <LineIcon
            name={icon}
            size={iconSizes.md}
            color={colors.ink}
            strokeWidth={1.8}
          />
          {count > 0 ? (
            <View style={styles.badge}>
              <Typography variation="body-xs" style={styles.badgeText}>
                {count > 99 ? "99+" : count}
              </Typography>
            </View>
          ) : showDot ? (
            <View style={styles.dot} />
          ) : null}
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
  outline: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
  },
  pressed: {
    backgroundColor: colors.canvasSunk,
  },
  dot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 12,
    height: 12,
    borderRadius: 8,
    backgroundColor: colors.error,
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  badge: {
    position: "absolute",
    top: 2,
    right: 0,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.error,
    borderWidth: 1.5,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.white,
  },
});
