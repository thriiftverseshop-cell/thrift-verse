import type { OrderDetail } from "@/lib/types/order";

export interface OrderItemsCardProps {
  order: Pick<OrderDetail, "items" | "product" | "payment" | "quantity">;
}
