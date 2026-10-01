import type { MyOrder } from "@/lib/my-orders";

export interface SalesTabProps {
  /** Sold and still on their way. */
  ongoing: MyOrder[];
  /** Delivered, refunded or cancelled. */
  past: MyOrder[];
  onOpenSale: (order: MyOrder) => void;
  onAddItem: () => void;
}
