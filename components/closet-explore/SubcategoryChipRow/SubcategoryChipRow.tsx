import { SelectableChip } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { SubcategoryChipRowProps } from "./SubcategoryChipRow.types";

/**
 * Explore discovery — under a picked category, "All" plus its sub-categories
 * (071) as a second sideways chip row. Nothing when the category has none.
 */
export function SubcategoryChipRow({ options, selected, onSelect }: SubcategoryChipRowProps) {
  if (options.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bar}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel="Sub-category"
    >
      <SelectableChip size="sm" label="All" selected={selected === null} onPress={() => onSelect(null)} />
      {options.map((sub) => (
        <SelectableChip
          key={sub.id}
          size="sm"
          label={sub.name}
          selected={selected === sub.id}
          onPress={() => onSelect(selected === sub.id ? null : sub.id)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Same reason as CategoryChipRow: don't let the row swell to fill the screen.
  bar: { flexGrow: 0, flexShrink: 0 },
  row: {
    gap: 8,
    paddingTop: 8,
    paddingBottom: 2,
    paddingHorizontal: spacing.gutter,
  },
});
