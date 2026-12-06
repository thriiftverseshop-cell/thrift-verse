import { LineIcon } from "@/components/_atomic/atoms";
import { SelectableChip } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, spacing } from "@/constants/tokens";
import { brandChips, TOP_BRANDS } from "@/lib/brands";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { BrandChipRowProps } from "./BrandChipRow.types";

/**
 * Explore discovery — a third sideways chip row under the sub-categories:
 * "All brands", the brands with the most listings here (075), and "More
 * brands" opening the full list with counts. Nothing when no listing here
 * names a brand.
 */
export function BrandChipRow({ brands, selected, onSelect }: BrandChipRowProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  if (brands.length === 0) return null;

  const chips = brandChips(brands, selected);
  const toggle = (id: string) => onSelect(selected === id ? null : id);

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bar}
        contentContainerStyle={styles.row}
        accessibilityRole="radiogroup"
        accessibilityLabel="Brand"
      >
        <SelectableChip size="sm" label="All brands" selected={selected === null} onPress={() => onSelect(null)} />
        {chips.map((brand) => (
          <SelectableChip
            key={brand.id}
            size="sm"
            label={brand.name}
            selected={selected === brand.id}
            onPress={() => toggle(brand.id)}
          />
        ))}
        {brands.length > TOP_BRANDS ? (
          <SelectableChip
            size="sm"
            label="More brands"
            trailingIcon="chevron-down"
            selected={false}
            onPress={() => setMoreOpen(true)}
          />
        ) : null}
      </ScrollView>

      <BottomSheet visible={moreOpen} onClose={() => setMoreOpen(false)} title="All brands" subtitle="How many listings each has here.">
        {brands.map((brand) => {
          const on = selected === brand.id;
          return (
            <Pressable
              key={brand.id}
              onPress={() => {
                toggle(brand.id);
                setMoreOpen(false);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${brand.name}, ${brand.count} listings`}
            >
              {({ pressed }) => (
                <View style={[styles.item, on && styles.itemOn, pressed && !on && styles.itemPressed]}>
                  {/* body = 16/24 · label = 13/18 */}
                  <Typography variation="body" style={styles.itemName} numberOfLines={1}>
                    {brand.name}
                  </Typography>
                  <Typography variation="label" style={styles.itemCount}>
                    {brand.count.toLocaleString()}
                  </Typography>
                  {on ? <LineIcon name="check" size={iconSizes.sm} color={colors.ink} strokeWidth={2} /> : null}
                </View>
              )}
            </Pressable>
          );
        })}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  // Same reason as CategoryChipRow: don't let the row swell to fill the screen.
  bar: { flexGrow: 0, flexShrink: 0 },
  row: {
    gap: 8,
    paddingTop: 8,
    paddingBottom: 2,
    paddingHorizontal: spacing.gutter,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  itemOn: { backgroundColor: alpha(colors.amber, 0.15) },
  itemPressed: { backgroundColor: colors.canvas },
  itemName: { flex: 1, color: colors.ink },
  itemCount: { color: colors.inkFaint, fontFamily: fonts.semibold, fontVariant: ["tabular-nums"] },
});
