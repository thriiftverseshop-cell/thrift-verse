import type { StoreOrder } from "@/lib/store-orders";

export interface RecentOrdersSectionProps {
  orders: StoreOrder[];
  loading: boolean;
  onOpenOrder: (order: StoreOrder) => void;
  onViewAll: () => void;
}
