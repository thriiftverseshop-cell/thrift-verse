import { formatRupees } from "@/lib/format-currency";
import { minOfferAmount } from "@/lib/price-offer-rules";

/**
 * The seller's "Open to offers" helper line on add / edit listing, worked out
 * from whatever is in the price field (a number, or the text being typed).
 * No React here.
 */
export function openToOffersHint(price: unknown): string {
  const value = Number(String(price ?? "").replace(/,/g, "").trim());
  const floor = Number.isFinite(value) && value > 0 ? minOfferAmount(value) : 0;
  const lowest = floor > 0 ? `${formatRupees(floor)} (50%)` : "50% of your price";
  return `Buyers can offer down to ${lowest}. You accept, counter or decline.`;
}
