import { SelectableChip } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { DEPARTMENTS } from "@/lib/departments";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { DepartmentPickerProps } from "./DepartmentPicker.types";

/**
 * "Who is it for?" (081): Women / Men / Kids / Unisex, one tap under the
 * category on add and edit listing. Tapping the picked chip again clears it.
 * The screen only renders it for a category that asks for a department.
 */
export function DepartmentPicker({ value, onChange, error, hint }: DepartmentPickerProps) {
  const note = error ?? hint;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Who is it for?">
      <Typography variation="h4" style={styles.label}>
        Who is it for?
      </Typography>
      <View style={styles.chips}>
        {DEPARTMENTS.map((department) => (
          <SelectableChip
            key={department.value}
            size="sm"
            label={department.label}
            selected={value === department.value}
            onPress={() => onChange(value === department.value ? null : department.value)}
          />
        ))}
      </View>
      {note ? (
        <Typography variation="caption" style={[styles.note, error ? styles.error : null]}>
          {note}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  note: { marginTop: spacing.sm, color: colors.inkFaint },
  error: { color: colors.error },
});
