import { ResultSummary, SelectableChip } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { SAVED_FILTERS, SAVED_SORTS } from "@/lib/saved-filters";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { SavedToolbarProps } from "./SavedToolbar.types";

/** Saved tab controls: All / Available / Sold chips with counts, then the count line and sort. */
export function SavedToolbar({ counts, filter, onFilter, sort, onOpenSort }: SavedToolbarProps) {
  const sortLabel = SAVED_SORTS.find((option) => option.value === sort)?.label ?? "Sort";
  const summary = counts.sold > 0 ? `${counts.all} saved · ${counts.sold} sold` : `${counts.all} saved`;

  return (
    <View>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {SAVED_FILTERS.map((option) => (
          <SelectableChip
            key={option.value}
            size="sm"
            label={`${option.label} · ${counts[option.value]}`}
            selected={filter === option.value}
            onPress={() => onFilter(option.value)}
          />
        ))}
      </View>
      <ResultSummary text={summary} actionLabel={sortLabel} actionIcon="chevron-down" onAction={onOpenSort} />
    </View>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.gutter,
  },
});
