import type { CheckoutTotals } from "@/lib/checkout-totals";
import type { CheckoutForm } from "@/lib/validations/checkout";
import type { OfferCodeTicketProps } from "../OfferCodeTicket";

export interface ReviewSummaryProps {
  /** Everything collected in steps 1 and 2. */
  values: CheckoutForm;
  totals: CheckoutTotals;
  item: {
    thumb?: string;
    title: string;
    /** "Qty 2 · Size M · Excellent". */
    meta: string;
    unitPrice: number;
    quantity: number;
  };
  /** Offer ticket state — hidden for coin payments and accepted offers. */
  offer: OfferCodeTicketProps;
  /**
   * Buying with an accepted offer (Make an offer): the subtotal reads as the
   * offer price against the struck list price, and discount codes are hidden.
   */
  priceOffer?: { unitPrice: number; listPrice: number } | null;
  /** Back to step 1. */
  onEditShipping: () => void;
}
