import type { MyOrder } from "@/lib/my-orders";

export interface SellingTabProps {
  ongoing: MyOrder[];
  past: MyOrder[];
  /** Opens the seller order screen (Send to NCM, tracking, refunds). */
  onOpenSale: (order: MyOrder) => void;
  onCallBuyer: (phone: string) => void;
  onAddItem: () => void;
  onStartStore: () => void;
}
