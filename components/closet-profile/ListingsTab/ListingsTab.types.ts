import type { Product } from "@/lib/types/database";

export interface ListingsTabProps {
  /** The user's own listings, every status. */
  listings: Product[];
  /** People who saved each listing, by product id. */
  saveCounts: Record<string, number>;
  loading: boolean;
  onAddItem: () => void;
  onPressListing: (product: Product) => void;
}
