import type { Product } from "@/lib/types/database";
import type { ShopStatus, ShopStatusCounts } from "../shopModels";

export interface ShopProductsProps {
  products: Product[];
  counts: ShopStatusCounts;
  status: ShopStatus;
  onStatusChange: (status: ShopStatus) => void;
  query: string;
  onQueryChange: (query: string) => void;
  loading: boolean;
  /** The store has no products at all — not just none under this chip. */
  hasAnyProduct: boolean;
  onPressProduct: (product: Product) => void;
}
