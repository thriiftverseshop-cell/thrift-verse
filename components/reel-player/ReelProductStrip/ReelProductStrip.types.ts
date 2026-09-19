import type { ReelProduct } from "@/lib/types/reels";

export interface ReelProductStripProps {
  /** 1–5 tagged items, in card order. */
  products: ReelProduct[];
  /** Available item tapped — open its product page. */
  onOpen: (product: ReelProduct) => void;
  /** Sold or unavailable item tapped — run a category search instead. */
  onSeeSimilar: (product: ReelProduct) => void;
}
