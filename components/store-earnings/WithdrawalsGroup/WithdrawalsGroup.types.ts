import type { Payout } from "@/lib/seller-earnings";

export interface WithdrawalsGroupProps {
  /** Caps label over the list ("Withdrawals"); none on All transactions. */
  label?: string;
  /** The requests to show, newest first. */
  payouts: Payout[];
  /** Shows a placeholder block while the first load is out. */
  loading?: boolean;
  /** Shown inside the group when there's nothing to list. */
  empty: { title: string; description: string };
  /** "View all" next to the label, when there's more than is shown. */
  onViewAll?: () => void;
  onOpenPayout: (payout: Payout) => void;
}
