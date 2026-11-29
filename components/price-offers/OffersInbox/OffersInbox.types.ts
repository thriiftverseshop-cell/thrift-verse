import type { PriceOfferRole } from "@/lib/price-offer-rules";

export interface OffersInboxProps {
  /** Store accounts only sell: they get Received alone, with no tabs. */
  showSent: boolean;
  /** Which tab opens first: "seller" = Received, "buyer" = Sent. */
  initialRole: PriceOfferRole;
  /** Room under the list (home indicator, a tab bar). */
  bottomPadding: number;
}
