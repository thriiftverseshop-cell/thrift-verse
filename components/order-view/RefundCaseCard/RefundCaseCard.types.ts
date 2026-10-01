import type { OrderRole } from "@/lib/order-detail-view";
import type { OrderDetail } from "@/lib/types/order";

export interface RefundCaseCardProps {
  refund: NonNullable<OrderDetail["refund"]>;
  role: OrderRole;
}
