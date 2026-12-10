import { CategoryCircle } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { useAppSelector } from "@/store/hooks";
import React, { useMemo } from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { HomeCategoriesProps } from "./HomeCategories.types";
import { homeCategoryItems } from "./categoryItems";

/**
 * Home section 3 — category circles. "All" wears the highlight (nothing is
 * filtered on Home); the row scrolls sideways through the admin-managed
 * categories (loaded at app start).
 */
export function HomeCategories({ onSelect }: HomeCategoriesProps) {
  const categories = useAppSelector((state) => state.categories.categories);
  const items = useMemo(() => homeCategoryItems(categories.map((c) => c.name)), [categories]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map(({ category, label, icon }) => (
        <CategoryCircle
          key={label}
          label={label}
          icon={icon}
          highlighted={category === undefined}
          onPress={() => {
            // "All" isn't a category pick, just a way into Explore.
            if (category) track(Events.CATEGORY_SELECTED, { category, source: "home" });
            onSelect(category);
          }}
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
