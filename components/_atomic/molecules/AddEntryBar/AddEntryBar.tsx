import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, fonts, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { AddEntryBarProps } from "./AddEntryBar.types";

/**
 * Slim dashed "+ Add item · live in a minute" bar — the profile's one create
 * entry (Flow 01, note 3). Styling lives on the inner View: NativeWind drops a
 * Pressable style function.
 */
export function AddEntryBar({ label, hint, onPress }: AddEntryBarProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={hint ? `${label}, ${hint}` : label}>
      {({ pressed }) => (
        <View style={[styles.bar, pressed && styles.pressed]}>
          <LineIcon name="plus" size={iconSizes.sm} color={colors.caramel} strokeWidth={2.4} />
          {/* button = 15/20 bold · label = 13/18 */}
          <Typography variation="button" style={styles.label}>
            {label}
          </Typography>
          {hint ? (
            <Typography variation="label" style={styles.hint} numberOfLines={1}>
              · {hint}
            </Typography>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: controlHeights.small,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    backgroundColor: colors.canvas,
  },
  pressed: { backgroundColor: colors.canvasSunk },
  label: { color: colors.caramel },
  hint: { flexShrink: 1, fontFamily: fonts.medium, color: colors.inkFaint },
});
