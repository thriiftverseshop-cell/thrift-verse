export interface EarningsSummaryProps {
  /** Delivered and ready to withdraw, in rupees. */
  confirmed: number;
  /** On its way to buyers; confirmed on delivery. */
  pending: number;
  /** Paid out to the store so far. */
  withdrawn: number;
  /** Pending + confirmed + withdrawn. */
  totalEarned: number;
  /** eSewa ID and QR are both linked — Withdraw stays off without them. */
  hasPayoutAccount: boolean;
  onWithdraw: () => void;
}
