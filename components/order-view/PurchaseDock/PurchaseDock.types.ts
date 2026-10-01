import type { OrderDetail } from "@/lib/types/order";

export interface PurchaseDockProps {
  order: OrderDetail;
  /** Pending, not yet with NCM, and yours. */
  canCancel: boolean;
  onCancel: () => void;
}
