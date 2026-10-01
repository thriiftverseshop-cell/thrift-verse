import { SelectableChip } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { countActiveFilters, filterChipLabels } from "@/lib/explore-filters";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { FilterChipRowProps } from "./FilterChipRow.types";

/**
 * Product results filter bar: "Filters · N", then Size / Condition / Price /
 * District chips that show the chosen value once set. All open the sheet.
 */
export function FilterChipRow({ filters, onOpenFilters }: FilterChipRowProps) {
  const active = countActiveFilters(filters);
  const labels = filterChipLabels(filters);
  const chips = [
    { key: "size", placeholder: "Size", value: labels.size },
    { key: "condition", placeholder: "Condition", value: labels.condition },
    { key: "price", placeholder: "Price", value: labels.price },
    { key: "district", placeholder: "District", value: labels.district },
  ];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      <SelectableChip
        size="sm"
        role="checkbox"
        icon="sliders"
        label={active ? `Filters · ${active}` : "Filters"}
        selected={active > 0}
        onPress={onOpenFilters}
      />
      {chips.map((chip) => (
        <SelectableChip
          key={chip.key}
          size="sm"
          role="checkbox"
          trailingIcon="chevron-down"
          label={chip.value ?? chip.placeholder}
          selected={chip.value !== null}
          onPress={onOpenFilters}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // ScrollView defaults to flexGrow: 1 — keep the chip row its own height.
  bar: { flexGrow: 0, flexShrink: 0 },
  row: {
    gap: 8,
    paddingTop: 14,
    paddingBottom: 2,
    paddingHorizontal: spacing.gutter,
  },
});
