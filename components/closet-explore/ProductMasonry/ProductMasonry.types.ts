import type { ProductWithStore } from "@/lib/types/database";

export interface ProductMasonryProps {
  products: ProductWithStore[];
  /** Shows skeleton tiles instead of products. */
  loading: boolean;
  onPressProduct: (product: ProductWithStore) => void;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string) => void;
}
