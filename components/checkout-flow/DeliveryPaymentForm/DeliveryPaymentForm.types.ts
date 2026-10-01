import type { CheckoutTotals } from "@/lib/checkout-totals";
import type { FreeDeliveryCampaign } from "@/lib/database-helpers";

export interface DeliveryPaymentFormProps {
  totals: CheckoutTotals;
  /** Running free-delivery campaign, to badge each method. */
  campaign: FreeDeliveryCampaign | null;
  /** Rupees still needed to unlock free delivery; 0 hides the hint. */
  unlockAmount: number;
  coinBalance: number;
  /** False while the coin rate is still a placeholder; a coin choice isn't dropped until it's real. */
  ratesLoaded: boolean;
  isGuest: boolean;
  onSignInToEarn: () => void;
}
