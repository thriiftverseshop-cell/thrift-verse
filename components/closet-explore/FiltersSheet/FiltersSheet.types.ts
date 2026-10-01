import type { ExploreFilters } from "@/lib/explore-filters";
import type { ProductSearch } from "@/lib/explore-search";
import type { ClothingSize } from "@/lib/size-preference";

export interface FiltersSheetProps {
  /** The applied search; the sheet edits a draft of its filters. */
  search: ProductSearch;
  /** Buyer's saved size — enables "My size first". */
  size: ClothingSize | null;
  onApply: (filters: ExploreFilters) => void;
  onClose: () => void;
}
