import { SelectableChip } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { CLOTHING_SIZES, type ClothingSize } from "@/lib/size-preference";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { SizePreferenceSheetProps } from "./SizePreferenceSheet.types";

/**
 * Lets the buyer pick the clothing size "Picked for you" leads with. One tap
 * picks and closes; "Any size" clears the preference.
 */
export function SizePreferenceSheet({ visible, selected, onSelect, onClose }: SizePreferenceSheetProps) {
  const choose = (size: ClothingSize | null) => {
    onSelect(size);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Your size"
      subtitle="Picked for you shows pieces in your size first."
    >
      <View style={styles.chips} accessibilityRole="radiogroup">
        <SelectableChip label="Any size" selected={selected === null} onPress={() => choose(null)} />
        {CLOTHING_SIZES.map((size) => (
          <SelectableChip
            key={size}
            label={size}
            selected={selected === size}
            onPress={() => choose(size)}
            accessibilityLabel={`Size ${size}`}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingBottom: 8,
  },
});
