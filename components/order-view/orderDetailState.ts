import type { OrderDetail } from "@/lib/types/order";

/** What the order routes load (app/order/hooks/useOrderDetail) and hand to a detail view. */
export interface OrderDetailState {
  order: OrderDetail | null;
  loading: boolean;
  refreshing: boolean;
  /** Bumps on pull to refresh — live NCM sections refetch on it. */
  refreshTrigger: number;
  loadOrder: () => void | Promise<void>;
  onRefresh: () => void;
}
