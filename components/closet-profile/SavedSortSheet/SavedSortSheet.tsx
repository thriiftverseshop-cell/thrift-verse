import { SelectableChip } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { SAVED_SORTS } from "@/lib/saved-filters";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { SavedSortSheetProps } from "./SavedSortSheet.types";

/** Pick how the Saved tab is ordered; choosing closes the sheet. */
export function SavedSortSheet({ visible, sort, onSelect, onClose }: SavedSortSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Sort saved">
      <View style={styles.options} accessibilityRole="radiogroup">
        {SAVED_SORTS.map((option) => (
          <SelectableChip
            key={option.value}
            label={option.label}
            selected={sort === option.value}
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
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingBottom: 8 },
});
