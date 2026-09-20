import type { StoreTopProduct } from "@/lib/store-performance";

export interface TopSellersGroupProps {
  /** Best earner first. */
  products: StoreTopProduct[];
  /** Caps label above the list. Default "Top sellers". */
  label?: string;
  /** Rows shown; the rest sit behind "View all". Default: every product. */
  limit?: number;
  /** Opens the full list; shown when there are more products than `limit`. */
  onViewAll?: () => void;
}
