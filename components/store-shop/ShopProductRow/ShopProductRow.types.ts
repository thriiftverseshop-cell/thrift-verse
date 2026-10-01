import type { Product } from "@/lib/types/database";

export interface ShopProductRowProps {
  product: Product;
  /** Last row in its group — drops the divider so it can't double the card's border. */
  isLast?: boolean;
  onPress: () => void;
}
