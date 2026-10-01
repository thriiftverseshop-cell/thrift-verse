import type { SavedSort } from "@/lib/saved-filters";

export interface SavedSortSheetProps {
  visible: boolean;
  sort: SavedSort;
  onSelect: (sort: SavedSort) => void;
  onClose: () => void;
}
