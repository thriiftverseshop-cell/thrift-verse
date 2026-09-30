import type { MyOrder } from "@/lib/my-orders";
import type { SellerEarningsSummary } from "@/lib/seller-earnings";

export interface OverviewTabProps {
  available: number;
  pending: number;
  withdrawn: number;
  /** This month's summary; null while it couldn't be loaded. */
  month: SellerEarningsSummary | null;
  /** "September". */
  monthLabel: string;
  /** eSewa ID payouts go to; null until one is linked. */
  paymentUsername: string | null;
  canWithdraw: boolean;
  /** Every sale, newest first — the first few are shown. */
  sales: MyOrder[];
  onWithdraw: () => void;
  onLinkPayment: () => void;
  onOpenPerformance: () => void;
  onSeeAllSales: () => void;
  onOpenSale: (order: MyOrder) => void;
  onAddItem: () => void;
}
