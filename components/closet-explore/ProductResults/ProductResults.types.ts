import type { ExploreStore, ProductSearch } from "@/lib/explore-search";
import type { ClothingSize } from "@/lib/size-preference";

export interface ProductResultsProps {
  search: ProductSearch;
  /** The viewer's id, so their own store isn't suggested as the top store. */
  viewerId?: string;
  /** Buyer's saved size — ranks first when "My size first" is on. */
  size: ClothingSize | null;
  isSearchSaved: boolean;
  onToggleSaveSearch: () => void;
  onOpenFilters: () => void;
  isFollowing: (storeId: string) => boolean;
  onToggleFollow: (storeId: string) => void;
  onPressStore: (store: ExploreStore) => void;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string) => void;
  bottomPadding: number;
}
