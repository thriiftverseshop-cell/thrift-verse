import type { PriceOfferRole } from "@/lib/price-offer-rules";
import type { PriceOfferSummary } from "@/lib/price-offers";

export interface OfferRowProps {
  offer: PriceOfferSummary;
  /** My side of it: "seller" in Received, "buyer" in Sent. */
  role: PriceOfferRole;
  onPress: () => void;
}
