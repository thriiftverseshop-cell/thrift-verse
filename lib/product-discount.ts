/**
 * The seller's "was" price and how much a buyer saves against it.
 *
 * Sellers enter "Original price" as a category field (`original_price`, seeded
 * in migration 014), so it lives in `products.details`, not its own column.
 * Same rules as the web card's getOriginalPrice / getDiscountPercent.
 */
export interface ProductDiscount {
  originalPrice: number;
  /** Whole-number percent off, always ≥ 1. */
  percent: number;
}

type Details = Record<string, string | number | null> | null | undefined;

/** Null unless the original price is a real number above the listed price and the saving rounds to at least 1%. */
export function productDiscount(details: Details, price: number): ProductDiscount | null {
  const raw = details?.original_price;
  if (raw == null || String(raw).trim() === "") return null;

  const originalPrice = typeof raw === "number" ? raw : parseFloat(String(raw).replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(originalPrice) || originalPrice <= price) return null;

  const percent = Math.round(((originalPrice - price) / originalPrice) * 100);
  return percent >= 1 ? { originalPrice, percent } : null;
}

/** What a card or product page shows as the price — one strike-through at most. */
export interface PriceDisplay {
  /** What the buyer pays now. */
  price: number;
  /** The struck-through price, or null. */
  was: number | null;
  /** "-55%" (the seller's own deal) or "15% off" / "Rs 200 off" (a Thriftverse offer), or null. */
  badge: string | null;
  /** The price comes from a Thriftverse offer. */
  thriftverseOffer: boolean;
}

/**
 * A live Thriftverse offer wins over the seller's "original price" deal: the
 * offer price leads and the list price is struck — never two struck prices.
 * `sale` is bestAutoOffer(product, liveOffers) from lib/platform-offers.
 */
export function priceDisplay(
  price: number,
  discount: ProductDiscount | null | undefined,
  sale: { salePrice: number; listPrice: number; badge: string } | null | undefined,
): PriceDisplay {
  if (sale && sale.salePrice < sale.listPrice) {
    return { price: sale.salePrice, was: sale.listPrice, badge: sale.badge, thriftverseOffer: true };
  }
  if (discount) return { price, was: discount.originalPrice, badge: `-${discount.percent}%`, thriftverseOffer: false };
  return { price, was: null, badge: null, thriftverseOffer: false };
}
