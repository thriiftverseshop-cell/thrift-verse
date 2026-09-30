import { OrderPlacedScreen } from "@/components/checkout-flow";
import { PurchaseDetailView } from "@/components/order-view";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useRef } from "react";
import { useOrderDetail } from "../order/hooks/useOrderDetail";

/**
 * A buyer's order. Straight from checkout (`from=checkout`) it's the "Order
 * placed!" receipt; from My Orders or a link, the full order view. Returning
 * to the screen (e.g. after filing a refund) reloads it.
 */
export default function PurchaseDetailRoute() {
  const detail = useOrderDetail();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { loadOrder } = detail;

  // useOrderDetail loads on mount, so skip the first focus.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      loadOrder();
    }, [loadOrder]),
  );

  if (from === "checkout" && detail.order) {
    return <OrderPlacedScreen order={detail.order} />;
  }
  return <PurchaseDetailView detail={detail} />;
}
