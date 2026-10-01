import type { useSaleActions } from "@/hooks/useSaleActions";
import type { OrderDetail } from "@/lib/types/order";

export interface SaleModalsProps {
  order: OrderDetail;
  actions: ReturnType<typeof useSaleActions>;
  /** Reload after an edit, or when the success sheet is dismissed. */
  onEdited: () => void;
  /** "Done" on the NCM success sheet. */
  onShipped: () => void;
}
