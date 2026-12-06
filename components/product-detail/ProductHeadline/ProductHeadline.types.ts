import type { ProductDiscount } from "@/lib/product-discount";

export interface ProductHeadlineProps {
  title: string;
  price: number;
  /** Seller's original price vs `price` — shown struck through with a "-55%" pill. */
  discount?: ProductDiscount | null;
  /** A live Thriftverse offer (useProductSale): its price leads, the list price is struck, "15% off" — wins over `discount`. */
  sale?: { salePrice: number; listPrice: number; badge: string } | null;
  available: boolean;
  /** products.availability_count. */
  stock: number;
  category: string;
  /** The listing takes offers — an "Open to offers" pill in the status row. */
  openToOffers?: boolean;
  /** The buyer's accepted offer: their price leads, the list price struck through. */
  offerPrice?: { amount: number; timeLeft: string | null } | null;
}
