import type { ProductDiscount } from "@/lib/product-discount";

export interface ProductHeadlineProps {
  title: string;
  price: number;
  /** Seller's original price vs `price` — shown struck through with a "-55%" pill. */
  discount?: ProductDiscount | null;
  available: boolean;
  /** products.availability_count. */
  stock: number;
  category: string;
}
