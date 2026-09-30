import { SelectableChip } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { hasPicks, picksChips } from "@/lib/shopping-preferences";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { PicksChipRowProps } from "./PicksChipRow.types";

/**
 * Explore opened from "Picked for you › See all": each of the buyer's picks
 * as a filled chip with a ×. Removing one widens the results for this visit
 * only — their saved picks stay as they are. "Clear" drops them all.
 */
export function PicksChipRow({ picks, onChange }: PicksChipRowProps) {
  const chips = picksChips(picks);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {chips.map((chip) => (
        <SelectableChip
          key={chip.key}
          size="sm"
          role="checkbox"
          label={chip.label}
          selected
          trailingIcon="close"
          onPress={() => onChange(hasPicks(chip.without) ? chip.without : null)}
          accessibilityLabel={`Remove ${chip.label}`}
        />
      ))}
      <SelectableChip size="sm" label="Clear" selected={false} onPress={() => onChange(null)} accessibilityLabel="Clear your picks" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Same box as CategoryChipRow, which it stands in for.
  bar: { flexGrow: 0, flexShrink: 0 },
  row: {
    gap: 8,
    paddingTop: 14,
    paddingBottom: 2,
    paddingHorizontal: spacing.gutter,
  },
});
