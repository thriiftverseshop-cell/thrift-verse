import { CategoryCircle } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { HomeCategoriesProps } from "./HomeCategories.types";
import { HOME_CATEGORIES } from "./categoryItems";

/**
 * Home section 3 — category circles. "All" wears the highlight (nothing is
 * filtered on Home); the row scrolls sideways since the app has nine categories.
 */
export function HomeCategories({ onSelect }: HomeCategoriesProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {HOME_CATEGORIES.map(({ category, label, icon }) => (
        <CategoryCircle
          key={label}
          label={label}
          icon={icon}
          highlighted={category === undefined}
          onPress={() => onSelect(category)}
          accessibilityLabel={category ? `Browse ${category}` : "Browse all"}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingTop: spacing.gutter,
    paddingHorizontal: spacing.gutter,
    gap: 12,
  },
});
