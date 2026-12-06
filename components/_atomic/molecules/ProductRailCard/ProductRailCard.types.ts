import type { OfferProduct } from "@/lib/platform-offers";
import type { ProductDiscount } from "@/lib/product-discount";

export interface ProductRailCardProps {
  title: string;
  price: number;
  /** Seller's original price vs `price` — adds a "-55%" pill on the photo and the struck-through "was" price. */
  discount?: ProductDiscount | null;
  /** The product row — a live Thriftverse offer then shows its price and "15% off" instead of the seller's deal. */
  offerProduct?: OfferProduct | null;
  imageUri?: string;
  /** Raw `products.condition`; shown as a chip over the photo. */
  condition?: string | null;
  onPress: () => void;
}
