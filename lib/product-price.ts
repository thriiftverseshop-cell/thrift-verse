/**
 * Product price display helpers.
 *
 * Mirrors `web/src/utils/formatPrice.ts` so the app and the website agree on
 * when a discount is shown and what percentage they claim.
 */

/**
 * Format a listed price for cards and listings, e.g. `NPR 1,300`.
 *
 * Groups thousands by hand instead of leaning on `Intl`, so the output is
 * identical on every JS engine the app ships on.
 */
export function formatProductPrice(price: number, currency = "NPR"): string {
  const rounded = Math.round(price);
  const sign = rounded < 0 ? "-" : "";
  const grouped = String(Math.abs(rounded)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  );
  return `${sign}${currency} ${grouped}`;
}

/**
 * Resolve the seller-declared "Original price" for a product.
 *
 * Sellers enter it as a structured category field (`original_price`, see the
 * `categories.fields` seed), so it lives in the product's `details` JSON rather
 * than its own column. Only returns a value when it is a valid number that is
 * actually higher than the listed price — otherwise there is no saving to show.
 */
export function getOriginalPrice(
  details: Record<string, string | number | null> | null | undefined,
  price: number,
): number | null {
  const raw = details?.original_price;
  if (raw == null || String(raw).trim() === "") return null;

  const original =
    typeof raw === "number"
      ? raw
      : parseFloat(String(raw).replace(/[^0-9.]/g, ""));

  if (isNaN(original) || original <= price) return null;

  return original;
}

/**
 * Percentage saved off the original price, rounded to a whole number.
 * Returns 0 when the inputs make no sense (nothing to advertise).
 */
export function getDiscountPercent(originalPrice: number, price: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}
