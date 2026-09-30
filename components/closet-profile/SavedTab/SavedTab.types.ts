import type { SavedFilter, SavedSort } from "@/lib/saved-filters";
import type { ProductWithStore } from "@/lib/types/database";

export interface SavedTabProps {
  /** Every saved listing, newest save first — the tab filters and sorts. */
  products: ProductWithStore[];
  loading: boolean;
  filter: SavedFilter;
  onFilter: (filter: SavedFilter) => void;
  sort: SavedSort;
  onOpenSort: () => void;
  /** Unsaves — the card leaves straight away and the parent offers Undo. */
  onRemove: (product: ProductWithStore) => void;
  onPressProduct: (product: ProductWithStore) => void;
  /** A sold card opens similar finds instead of the dead listing. */
  onSeeSimilar: (product: ProductWithStore) => void;
}
