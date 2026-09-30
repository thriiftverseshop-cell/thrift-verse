import type { MyOrder } from "@/lib/my-orders";

export interface BuyingTabProps {
  ongoing: MyOrder[];
  past: MyOrder[];
  /** Opens the purchase screen (tracking lives there). */
  onOpenOrder: (order: MyOrder) => void;
  onHelp: () => void;
  onExplore: () => void;
}
