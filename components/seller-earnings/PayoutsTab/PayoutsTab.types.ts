import type { Payout } from "@/lib/seller-earnings";

export interface PayoutsTabProps {
  payouts: Payout[];
  /** Asked for and not yet sent, in rupees. */
  requested: number;
  /** Sent to the seller so far, in rupees. */
  withdrawn: number;
  onOpenPayout: (payout: Payout) => void;
}
