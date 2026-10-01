import { PurchaseDetailView, SaleDetailView } from "@/components/order-view";
import { useAuth } from "@/contexts/AuthContext";
import React from "react";
import { useOrderDetail } from "./hooks/useOrderDetail";

/**
 * Order detail by id. Sellers get the sale view; anyone else — e.g. a buyer
 * opening an order notification, which always links here — gets the buyer view.
 */
export default function OrderDetailRoute() {
  const { user } = useAuth();
  const detail = useOrderDetail();
  const { order } = detail;
  const buyerView = !!order && order.type === "order" && user?.id !== order.sellerId;

  return buyerView ? <PurchaseDetailView detail={detail} /> : <SaleDetailView detail={detail} />;
}
