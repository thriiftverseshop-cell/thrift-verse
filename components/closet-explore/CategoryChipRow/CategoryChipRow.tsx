import { SelectableChip } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { useAppSelector } from "@/store/hooks";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { CategoryChipRowProps } from "./CategoryChipRow.types";

/** Explore discovery — "All" plus every admin-managed category as one sideways chip row. */
export function CategoryChipRow({ selected, onSelect }: CategoryChipRowProps) {
  const categories = useAppSelector((state) => state.categories.categories);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bar}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
    >
      <SelectableChip size="sm" label="All" selected={selected === null} onPress={() => onSelect(null)} />
      {categories.map(({ id, name }) => (
        <SelectableChip
          key={id}
          size="sm"
          label={name}
          selected={selected === name}
          onPress={() => {
            track(Events.CATEGORY_SELECTED);
            onSelect(name);
          }}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // ScrollView defaults to flexGrow: 1 — without this the chip row swells to
  // fill empty space and pushes the content (and empty states) down.
  bar: { flexGrow: 0, flexShrink: 0 },
  row: {
    gap: 8,
    paddingTop: 14,
    paddingBottom: 2,
    paddingHorizontal: spacing.gutter,
  },
});
