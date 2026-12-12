import type { SavedProductInfo } from "@/hooks/useSavedProducts";
import type { ProductWithStore } from "@/lib/types/database";
import type { Reel } from "@/lib/types/reels";

export interface ProductMasonryProps {
  products: ProductWithStore[];
  /** Reels mixed in among the products, in the order given. */
  reels?: Reel[];
  /** Shows skeleton tiles instead of products. */
  loading: boolean;
  onPressProduct: (product: ProductWithStore) => void;
  onPressReel?: (reel: Reel) => void;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string, product?: SavedProductInfo) => void;
}
