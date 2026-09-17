import type { ProductWithStore } from "@/lib/types/database";

/** Clothing sizes a buyer can pick for "Picked for you". */
export const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;
export type ClothingSize = (typeof CLOTHING_SIZES)[number];

export const SIZE_PREFERENCE_STORAGE_KEY = "buyer.sizePreference";

export function isClothingSize(value: unknown): value is ClothingSize {
  return typeof value === "string" && (CLOTHING_SIZES as readonly string[]).includes(value);
}

/**
 * Whether a listing is in the given size. Sellers type size as free text in
 * `details.size` ("M", "Size M, length 28in", "m/l"), so match the size as a
 * whole word, case-insensitively — "M" must not match "XL" or "medium-ish".
 */
export function productMatchesSize(product: ProductWithStore, size: ClothingSize): boolean {
  const text = (product as { details?: Record<string, unknown> | null }).details?.size;
  if (typeof text !== "string") return false;
  return new RegExp(`(^|[^a-z])${size}([^a-z]|$)`, "i").test(text);
}

/** Listings in the buyer's size first, keeping the original order within each group. */
export function rankBySize(products: ProductWithStore[], size: ClothingSize | null): ProductWithStore[] {
  if (!size) return products;
  const inSize = products.filter((p) => productMatchesSize(p, size));
  return [...inSize, ...products.filter((p) => !inSize.includes(p))];
}
