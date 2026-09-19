import type { MyOrder } from "@/lib/my-orders";

export interface SellingTabProps {
  ongoing: MyOrder[];
  past: MyOrder[];
  /** Opens the seller order screen (Send to NCM, tracking, refunds). */
  onOpenSale: (order: MyOrder) => void;
  onCallBuyer: (phone: string) => void;
  onAddItem: () => void;
  onStartStore: () => void;
  /** The seller's balance, already formatted ("Rs 1,500"); `pending` omitted when nothing is on hold. */
  earnings: { available: string; pending?: string };
  /** Opens Earnings — what the sales netted and the payouts. */
  onOpenEarnings: () => void;
}
