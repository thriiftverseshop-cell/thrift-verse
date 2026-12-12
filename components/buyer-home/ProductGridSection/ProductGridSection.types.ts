import type { SavedProductInfo } from "@/hooks/useSavedProducts";
import type { ProductWithStore } from "@/lib/types/database";

export interface ProductGridSectionProps {
  title: string;
  /** "Title · detail" — e.g. the buyer's size. */
  detail?: string;
  onPressDetail?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  products: ProductWithStore[];
  /** Shows skeleton cards; the section hides itself when loaded and empty. */
  loading: boolean;
  onPressProduct: (product: ProductWithStore) => void;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string, product?: SavedProductInfo) => void;
}
