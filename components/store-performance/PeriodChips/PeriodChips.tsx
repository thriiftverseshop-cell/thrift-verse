import { SelectableChip } from "@/components/_atomic/molecules";
import { PeriodSheet } from "@/components/seller-performance";
import { spacing } from "@/constants/tokens";
import { MORE_PERIODS, QUICK_PERIODS } from "@/lib/earnings-period";
import React, { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { PeriodChipsProps } from "./PeriodChips.types";

/**
 * The period picker at the top of store Performance: quick ranges as chips,
 * and a "More" chip that opens the closet's PeriodSheet for the longer ones.
 * "More" takes the chosen range's name while one of those is active.
 */
export function PeriodChips({ value, onChange }: PeriodChipsProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const more = MORE_PERIODS.find((option) => option.value === value);

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityRole="radiogroup"
      >
        {QUICK_PERIODS.map((option) => (
          <SelectableChip
            key={option.value}
            size="sm"
            label={option.label}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
          />
        ))}
        <SelectableChip
          size="sm"
          label={more?.label ?? "More"}
          trailingIcon="chevron-down"
          selected={!!more}
          onPress={() => setSheetOpen(true)}
          accessibilityLabel={more ? `${more.label}, change range` : "More ranges"}
        />
      </ScrollView>

      <PeriodSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} value={value} onSelect={onChange} />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingVertical: spacing.md },
});
