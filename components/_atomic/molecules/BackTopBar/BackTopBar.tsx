import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { CircleIconButton } from "../CircleIconButton";
import type { BackTopBarProps } from "./BackTopBar.types";

/** Pushed-screen header: back disc, centred title, optional right action (Flow 01 F / G). */
export function BackTopBar({ title, onBack, right }: BackTopBarProps) {
  return (
    <View style={styles.bar}>
      {onBack ? (
        <CircleIconButton icon="chevron-left" onPress={onBack} accessibilityLabel="Go back" />
      ) : (
        <View style={styles.side} />
      )}
      {/* h2 = 20/26 */}
      <Typography variation="h2" style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </Typography>
      <View style={styles.side}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.gutter,
  },
  title: { flex: 1, textAlign: "center", fontFamily: fonts.extrabold, color: colors.ink },
  // Same width as the back disc so the title stays centred, with or without it.
  side: { width: controlHeights.iconButton, alignItems: "flex-end" },
});
