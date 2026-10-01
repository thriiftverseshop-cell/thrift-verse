import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { useIsOnline } from "@/hooks/useIsOnline";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Clears the 72pt closet tab bar and the store bar, with a little air.
const ABOVE_TAB_BAR = 84;

/**
 * App-wide "you're offline" pill. Floats above the tab bar and never takes
 * touches, so screens underneath keep scrolling through what's already loaded.
 */
export function OfflineBanner() {
  const isOnline = useIsOnline();
  const insets = useSafeAreaInsets();

  if (isOnline) return null;

  return (
    <View
      pointerEvents="none"
      style={[styles.container, { bottom: insets.bottom + ABOVE_TAB_BAR }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <View style={styles.pill}>
        <Typography variation="body-xs" style={styles.label}>
          You&apos;re offline · showing saved content
        </Typography>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 9998,
  },
  pill: {
    backgroundColor: colors.ink,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  label: {
    color: colors.white,
  },
});
