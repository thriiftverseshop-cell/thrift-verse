import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { OutlinePillButtonProps } from "./OutlinePillButton.types";

/**
 * Quiet white pill with a soft border — "Edit profile", "Share closet", and
 * filled with ink as "solid" where one of a pair leads (Follow next to Share).
 * (ui/Button's secondary is an ink outline; this is the lighter Flow 01 one.)
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function OutlinePillButton({ label, icon, onPress, style, variant = "outline" }: OutlinePillButtonProps) {
  const solid = variant === "solid";

  return (
    <Pressable onPress={onPress} style={style} accessibilityRole="button" accessibilityLabel={label}>
      {({ pressed }) => (
        <View style={[styles.pill, solid && styles.solid, pressed && (solid ? styles.solidPressed : styles.pressed)]}>
          {icon ? (
            <LineIcon name={icon} size={iconSizes.sm} color={solid ? colors.white : colors.ink} strokeWidth={2} />
          ) : null}
          {/* button = 15/20 bold */}
          <Typography variation="button" style={[styles.label, solid && styles.labelSolid]} numberOfLines={1}>
            {label}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: controlHeights.small,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  solid: { backgroundColor: colors.ink, borderColor: colors.ink },
  pressed: { backgroundColor: colors.canvas },
  solidPressed: { opacity: 0.85 },
  label: { color: colors.ink },
  labelSolid: { color: colors.white },
});
