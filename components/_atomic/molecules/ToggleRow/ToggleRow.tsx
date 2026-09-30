import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { StyleSheet, Switch, View } from "react-native";
import type { ToggleRowProps } from "./ToggleRow.types";

/** Label and helper text with a switch on the right (ink when on). */
export function ToggleRow({ label, description, value, onValueChange, disabled = false }: ToggleRowProps) {
  return (
    <View style={[styles.row, disabled && styles.disabled]}>
      <View style={styles.text}>
        {/* h4 = 16/22 · caption = 12/16 */}
        <Typography variation="h4" style={styles.label}>
          {label}
        </Typography>
        {description ? (
          <Typography variation="caption" style={styles.description}>
            {description}
          </Typography>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ false: colors.lineStrong, true: colors.ink }}
        thumbColor={colors.white}
        ios_backgroundColor={colors.lineStrong}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  disabled: {
    opacity: 0.55,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  description: {
    color: colors.inkFaint,
  },
});
