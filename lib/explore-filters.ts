import type { ClothingSize } from "@/lib/size-preference";
import { SHOP_DEPARTMENTS, type ShopDepartment } from "@/lib/departments";
import { formatRupees } from "@/lib/format-currency";

/** Explore result filters (the Filters sheet + chip row). Pure data, no React. */

export type ExploreSort = "newest" | "price-asc" | "price-desc";

export const EXPLORE_SORTS: { value: ExploreSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price ↑" },
  { value: "price-desc", label: "Price ↓" },
];

export type ConditionFilter = "brand_new" | "excellent" | "lightly_used" | "vintage";

/**
 * Condition chips and the raw `products.condition` values each one covers:
 * current listings store the form label ("Excellent Condition"), older rows
 * the retired enum values ("like_new").
 */
export const CONDITION_FILTERS: { value: ConditionFilter; label: string; matches: string[] }[] = [
  { value: "brand_new", label: "Brand new", matches: ["Brand New", "brand_new"] },
  { value: "excellent", label: "Excellent", matches: ["Excellent Condition", "excellent", "like_new"] },
  { value: "lightly_used", label: "Lightly used", matches: ["Lightly Used", "lightly_used", "gently_used"] },
  { value: "vintage", label: "Vintage", matches: ["Vintage Item", "Vintage", "vintage", "thrifted_chic"] },
];

export const PRICE_RANGES: { label: string; min: number | null; max: number | null }[] = [
  { label: "Under 500", min: null, max: 500 },
  { label: "500–2,000", min: 500, max: 2000 },
  { label: "2,000+", min: 2000, max: null },
];

export interface ExploreFilters {
  /** Women / Men / Kids (081), or null for everyone. */
  department: ShopDepartment | null;
  /** Ranks the buyer's saved size first; not a filter. */
  sizeFirst: boolean;
  sizes: ClothingSize[];
  conditions: ConditionFilter[];
  minPrice: number | null;
  maxPrice: number | null;
  district: string | null;
  sort: ExploreSort;
}

export const DEFAULT_FILTERS: ExploreFilters = {
  department: null,
  sizeFirst: false,
  sizes: [],
  conditions: [],
  minPrice: null,
  maxPrice: null,
  district: null,
  sort: "newest",
};

/** Groups that differ from the defaults — the "Filters · N" count. */
export function countActiveFilters(filters: ExploreFilters): number {
  return [
    filters.department !== null,
    filters.sizeFirst,
    filters.sizes.length > 0,
    filters.conditions.length > 0,
    filters.minPrice !== null || filters.maxPrice !== null,
    filters.district !== null,
    filters.sort !== "newest",
  ].filter(Boolean).length;
}

export function toggleValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** Short summaries for the chip row; null while a group is unset. */
export function filterChipLabels(filters: ExploreFilters) {
  const conditionLabel = (value: ConditionFilter) =>
    CONDITION_FILTERS.find((c) => c.value === value)?.label ?? value;
  const { minPrice: min, maxPrice: max } = filters;

  return {
    department: SHOP_DEPARTMENTS.find((d) => d.value === filters.department)?.label ?? null,
    size: filters.sizes.length ? `Size · ${filters.sizes.join(", ")}` : null,
    condition: filters.conditions.length
      ? filters.conditions.length === 1
        ? conditionLabel(filters.conditions[0])
        : `${filters.conditions.length} conditions`
      : null,
    price:
      min !== null && max !== null
        ? `${formatRupees(min)}–${max.toLocaleString()}`
        : min !== null
          ? `${formatRupees(min)}+`
          : max !== null
            ? `Under ${formatRupees(max)}`
            : null,
    district: filters.district,
  };
}
