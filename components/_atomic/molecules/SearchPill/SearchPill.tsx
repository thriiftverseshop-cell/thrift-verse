import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { SearchPillProps } from "./SearchPill.types";

/**
 * Search-shaped button that opens the search screen. ui/SearchInput is a real
 * text field; this is only the entry point to it. Same height and text size as
 * the app's inputs (50 / 16).
 *
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function SearchPill({ placeholder, onPress, accessibilityLabel }: SearchPillProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="search"
      accessibilityLabel={accessibilityLabel ?? placeholder}
      style={styles.touch}
    >
      {({ pressed }) => (
        <View style={[styles.pill, pressed && styles.pressed]}>
          <LineIcon name="search" size={iconSizes.md} color={colors.inkFaint} strokeWidth={2} />
          <Typography variation="h4" style={styles.placeholder} numberOfLines={1}>
            {placeholder}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: {
    marginTop: spacing.md,
    marginHorizontal: spacing.gutter,
  },
  pill: {
    height: controlHeights.input,
    paddingHorizontal: spacing.gutter,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  pressed: {
    backgroundColor: colors.canvas,
  },
  // h4 = 16/22, set in the regular weight like input text.
  placeholder: {
    flex: 1,
    fontFamily: fonts.regular,
    color: colors.inkFaint,
  },
});
