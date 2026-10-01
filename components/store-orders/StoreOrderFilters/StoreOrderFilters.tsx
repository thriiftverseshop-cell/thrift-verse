import { SelectableChip } from "@/components/_atomic/molecules";
import { colors, spacing } from "@/constants/tokens";
import { STORE_ORDER_FILTERS } from "@/lib/store-orders";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import type { StoreOrderFiltersProps } from "./StoreOrderFilters.types";

/** The Orders tab's status chips, each with its count; pinned above the list. */
export function StoreOrderFilters({ value, counts, onChange }: StoreOrderFiltersProps) {
  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        accessibilityRole="radiogroup"
        accessibilityLabel="Filter orders by status"
      >
        {STORE_ORDER_FILTERS.map((option) => (
          <SelectableChip
            key={option.value}
            size="sm"
            label={option.label}
            count={counts[option.value]}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingVertical: 12 },
});
