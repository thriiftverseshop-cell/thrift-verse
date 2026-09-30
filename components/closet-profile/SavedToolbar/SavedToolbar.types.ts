import type { SavedFilter, SavedSort } from "@/lib/saved-filters";

export interface SavedToolbarProps {
  counts: Record<SavedFilter, number>;
  filter: SavedFilter;
  onFilter: (filter: SavedFilter) => void;
  sort: SavedSort;
  onOpenSort: () => void;
}
