import type { SavedProductInfo } from "@/hooks/useSavedProducts";
import type { ExploreTab } from "@/hooks/useExploreState";
import type { ExploreStore, ProductSearch } from "@/lib/explore-search";
import type { ClothingSize } from "@/lib/size-preference";

export interface AllResultsProps {
  search: ProductSearch;
  /** Buyer's saved size — ranks first when "My size first" is on. */
  size: ClothingSize | null;
  /** The viewer's id, so they don't appear in their own results. */
  viewerId?: string;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string, product?: SavedProductInfo) => void;
  isFollowing: (storeId: string) => boolean;
  onToggleFollow: (storeId: string) => void;
  onPressStore: (store: ExploreStore) => void;
  /** A section's "See all" — switches to that section's own tab. */
  onSeeAll: (tab: Exclude<ExploreTab, "all">) => void;
  bottomPadding: number;
}
