import { SelectableChip } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { spacing } from "@/constants/tokens";
import { MORE_PERIODS } from "@/lib/earnings-period";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PeriodSheetProps } from "./PeriodSheet.types";

/** The longer ranges behind Performance's "More" chip. Picking one closes the sheet. */
export function PeriodSheet({ visible, onClose, value, onSelect }: PeriodSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Pick a range">
      <View style={styles.options} accessibilityRole="radiogroup">
        {MORE_PERIODS.map((option) => (
          <SelectableChip
            key={option.value}
            label={option.label}
            selected={option.value === value}
            onPress={() => {
              onSelect(option.value);
              onClose();
            }}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingBottom: spacing.md },
});
