import type { NCMOrderStatusItem } from "@/lib/ncm-helpers";
import type { OrderRole } from "@/lib/order-detail-view";

export interface CourierTrackingCardProps {
  role: OrderRole;
  ncmOrderId: number;
  /** Newest first (useCourierTimeline). */
  events: NCMOrderStatusItem[];
  loading: boolean;
  error: string | null;
  /** Seller only: pull the latest status from NCM. */
  onSync?: () => Promise<void>;
  /** Seller only: has NCM remitted the COD cash ("Pending" / "Completed"). */
  paymentStatus?: string | null;
  /** Seller only: what NCM bills for the route — never shown to buyers. */
  deliveryCharge?: number | null;
}
