import type { StoreOrder, StoreOrderFilter } from "@/lib/store-orders";

export interface StoreOrderListProps {
  /** Still to pack, ship or settle. */
  ongoing: StoreOrder[];
  /** Delivered, cancelled or refunded. */
  finished: StoreOrder[];
  filter: StoreOrderFilter;
  /** No orders at all, as opposed to none under this filter. */
  hasNoOrders: boolean;
  loading: boolean;
  onOpenOrder: (order: StoreOrder) => void;
  onCallBuyer: (phone: string) => void;
}
