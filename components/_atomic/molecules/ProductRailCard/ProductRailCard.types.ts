import type { ProductDiscount } from "@/lib/product-discount";

export interface ProductRailCardProps {
  title: string;
  price: number;
  /** Seller's original price vs `price` — adds a "-55%" pill on the photo and the struck-through "was" price. */
  discount?: ProductDiscount | null;
  imageUri?: string;
  /** Raw `products.condition`; shown as a chip over the photo. */
  condition?: string | null;
  onPress: () => void;
}
