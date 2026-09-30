import type { SellerNoun } from "@/lib/reel-copy";
import type { ReelProduct } from "@/lib/types/reels";

export interface ReelProductStripProps {
  /** 1–5 tagged items, in card order. */
  products: ReelProduct[];
  /** Who posted the reel — a closet's piece sold, a store's is out of stock. */
  noun: SellerNoun;
  /** Available item tapped — open its product page. */
  onOpen: (product: ReelProduct) => void;
  /** Sold or unavailable item tapped — run a category search instead. */
  onSeeSimilar: (product: ReelProduct) => void;
}
