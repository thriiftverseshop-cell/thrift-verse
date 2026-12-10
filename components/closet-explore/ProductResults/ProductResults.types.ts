import type { SavedProductInfo } from "@/hooks/useSavedProducts";
import type { ProductSearch } from "@/lib/explore-search";
import type { ClothingSize } from "@/lib/size-preference";

export interface ProductResultsProps {
  search: ProductSearch;
  /** Buyer's saved size — ranks first when "My size first" is on. */
  size: ClothingSize | null;
  isSearchSaved: boolean;
  onToggleSaveSearch: () => void;
  onOpenFilters: () => void;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string, product?: SavedProductInfo) => void;
  bottomPadding: number;
}
