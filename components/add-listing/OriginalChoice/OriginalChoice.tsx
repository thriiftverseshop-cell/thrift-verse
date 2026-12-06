import { SelectableChip } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { COPIES_NOT_ALLOWED, ORIGINAL_OPTIONS } from "@/lib/brands";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OriginalChoiceProps } from "./OriginalChoice.types";

/**
 * "Is it original?" (075) — asked under Brand once a real brand is picked.
 * Only Original or Not sure: copies aren't allowed, and the hint says so.
 */
export function OriginalChoice({ value, onChange, error }: OriginalChoiceProps) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Is it original?">
      <Typography variation="h4" style={styles.label}>
        Is it original?
      </Typography>
      <View style={styles.chips}>
        {ORIGINAL_OPTIONS.map((option) => (
          <SelectableChip
            key={option.value}
            size="sm"
            label={option.label}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
      {error ? (
        <Typography variation="caption" style={[styles.note, styles.error]}>
          {error}
        </Typography>
      ) : null}
      <Typography variation="caption" style={styles.note}>
        {COPIES_NOT_ALLOWED}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  note: { marginTop: spacing.sm, color: colors.inkFaint },
  error: { color: colors.error },
});
