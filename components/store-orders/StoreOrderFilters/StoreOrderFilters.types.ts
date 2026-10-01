import type { StoreOrderFilter } from "@/lib/store-orders";

export interface StoreOrderFiltersProps {
  value: StoreOrderFilter;
  /** Orders behind each chip. */
  counts: Record<StoreOrderFilter, number>;
  onChange: (filter: StoreOrderFilter) => void;
}
