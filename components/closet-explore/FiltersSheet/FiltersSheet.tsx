import { FilterGroup, PriceRangeFields, SelectableChip, ToggleRow } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import { useMatchCount } from "@/hooks/useMatchCount";
import { Events, track } from "@/lib/analytics/events";
import { trackFilterChanges } from "@/lib/analytics/filters";
import { departmentsReady, SHOP_DEPARTMENTS } from "@/lib/departments";
import {
  CONDITION_FILTERS,
  DEFAULT_FILTERS,
  EXPLORE_SORTS,
  type ExploreFilters,
  PRICE_RANGES,
  toggleValue,
} from "@/lib/explore-filters";
import { CLOTHING_SIZES } from "@/lib/size-preference";
import { useAppSelector } from "@/store/hooks";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { DISTRICT_OPTIONS } from "./districtOptions";
import type { FiltersSheetProps } from "./FiltersSheet.types";

/**
 * Explore Filters (B3). Edits a draft; the apply button shows the live match
 * count and commits. Mount it only while open so each open starts from the
 * applied filters.
 */
export function FiltersSheet({ search, size, onApply, onClose }: FiltersSheetProps) {
  const [draft, setDraft] = useState<ExploreFilters>(search.filters);
  const count = useMatchCount({ ...search, filters: draft }, true);
  // The applied filters' count, for filter_applied's results_before.
  const appliedCount = useMatchCount(search, true);
  const update = (patch: Partial<ExploreFilters>) => setDraft((current) => ({ ...current, ...patch }));
  // Women / Men / Kids (081) — not before it's applied.
  const showDepartments = departmentsReady(useAppSelector((state) => state.categories.categories));

  // Mounted only while open, so once per opening.
  useEffect(() => {
    track(Events.FILTER_OPENED, { screen: "explore", category: search.category ?? search.filters.department ?? undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title="Filters"
      headerRight={
        <Pressable onPress={() => setDraft(DEFAULT_FILTERS)} hitSlop={10} accessibilityRole="button">
          <Typography variation="label" style={styles.reset}>
            Reset
          </Typography>
        </Pressable>
      }
      footer={
        <Button
          size="hero"
          label={count === null ? "Show finds" : `Show ${count.toLocaleString()} ${count === 1 ? "find" : "finds"}`}
          onPress={() => {
            trackFilterChanges({
              before: search.filters,
              after: draft,
              resultsBefore: appliedCount,
              resultsAfter: count,
              category: search.category,
              screen: "explore",
            });
            onApply(draft);
            onClose();
          }}
        />
      }
    >
      {showDepartments ? (
        <FilterGroup label="Who it's for">
          {SHOP_DEPARTMENTS.map((option) => (
            <SelectableChip
              key={option.value}
              label={option.label}
              selected={draft.department === option.value}
              onPress={() => update({ department: draft.department === option.value ? null : option.value })}
            />
          ))}
        </FilterGroup>
      ) : null}

      <ToggleRow
        label="My size first"
        description={size ? `Size ${size}, from your picks` : "Add your size in Settings › Shopping picks to turn this on"}
        value={draft.sizeFirst && size !== null}
        onValueChange={(sizeFirst) => update({ sizeFirst })}
        disabled={size === null}
      />

      <FilterGroup label="Size">
        {CLOTHING_SIZES.map((option) => (
          <SelectableChip
            key={option}
            role="checkbox"
            label={option}
            selected={draft.sizes.includes(option)}
            onPress={() => update({ sizes: toggleValue(draft.sizes, option) })}
          />
        ))}
      </FilterGroup>

      <FilterGroup label="Condition">
        {CONDITION_FILTERS.map((option) => (
          <SelectableChip
            key={option.value}
            role="checkbox"
            label={option.label}
            selected={draft.conditions.includes(option.value)}
            onPress={() => update({ conditions: toggleValue(draft.conditions, option.value) })}
          />
        ))}
      </FilterGroup>

      <FilterGroup label="Price" wrap={false}>
        <PriceRangeFields
          min={draft.minPrice}
          max={draft.maxPrice}
          onChange={({ min, max }) => update({ minPrice: min, maxPrice: max })}
        />
        <View style={styles.chips}>
          {PRICE_RANGES.map((range) => (
            <SelectableChip
              key={range.label}
              label={range.label}
              selected={draft.minPrice === range.min && draft.maxPrice === range.max}
              onPress={() => update({ minPrice: range.min, maxPrice: range.max })}
            />
          ))}
        </View>
      </FilterGroup>

      <FilterGroup label="Sort">
        {EXPLORE_SORTS.map((option) => (
          <SelectableChip
            key={option.value}
            label={option.label}
            selected={draft.sort === option.value}
            onPress={() => update({ sort: option.value })}
          />
        ))}
      </FilterGroup>

      <FilterGroup label="District" wrap={false}>
        <Select
          value={draft.district ?? ""}
          options={DISTRICT_OPTIONS}
          onChange={(value) => update({ district: value || null })}
          placeholder="Any district"
          modalTitle="District"
          searchable
          searchPlaceholder="Search districts…"
        />
      </FilterGroup>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  reset: { fontFamily: fonts.extrabold, color: colors.caramel },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
