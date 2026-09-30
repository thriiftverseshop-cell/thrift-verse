import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { TabTitleBarProps } from "./TabTitleBar.types";

/**
 * Header for a tab screen — there's nowhere to go back to, so the title sits
 * left as the page's name, with room for more than one action on the right.
 * Pushed screens use BackTopBar instead.
 */
export function TabTitleBar({ title, actions }: TabTitleBarProps) {
  return (
    <View style={styles.bar}>
      {/* h1 = 24/30 */}
      <Typography variation="h1" style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </Typography>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 56,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.gutter,
  },
  title: { flex: 1, fontFamily: fonts.extrabold, letterSpacing: -0.3, color: colors.ink },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
});
