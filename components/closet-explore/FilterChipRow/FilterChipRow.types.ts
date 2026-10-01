import type { ExploreFilters } from "@/lib/explore-filters";

export interface FilterChipRowProps {
  filters: ExploreFilters;
  /** Every chip opens the Filters sheet. */
  onOpenFilters: () => void;
}
