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
  /** Offer ticket state — hidden for coin payments. */
  offer: OfferCodeTicketProps;
  /** Back to step 1. */
  onEditShipping: () => void;
}
