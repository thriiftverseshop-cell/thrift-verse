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
