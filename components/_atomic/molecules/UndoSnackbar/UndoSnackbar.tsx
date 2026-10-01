import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius, shadows, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import type { UndoSnackbarProps } from "./UndoSnackbar.types";

/**
 * Dark snackbar pinned above the tab bar — "Removed from Saved · Undo".
 * Mount it while there's something to undo; it slides up in and fades down
 * out. The parent owns the timer.
 */
export function UndoSnackbar({ message, actionLabel = "Undo", onAction, bottom }: UndoSnackbarProps) {
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(160)}
      style={[styles.bar, { bottom }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      {/* body-sm = 15/21 · button = 15/20 bold */}
      <Typography variation="body-sm" style={styles.message} numberOfLines={1}>
        {message}
      </Typography>
      <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button" accessibilityLabel={actionLabel}>
        <Typography variation="button" style={styles.action}>
          {actionLabel}
        </Typography>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: spacing.gutter,
    right: spacing.gutter,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.card,
    backgroundColor: colors.ink,
    boxShadow: shadows.L2,
  },
  message: { flex: 1, color: alpha(colors.white, 0.92) },
  action: { color: colors.gold },
});
