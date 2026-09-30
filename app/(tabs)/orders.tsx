import { LegacyOrdersScreen } from "@/components/orders/LegacyOrdersScreen";
import { StoreOrdersScreen } from "@/components/store-orders";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import React from "react";

/**
 * Orders tab. Store accounts in Seller view get the store Orders screen; the
 * closet layout only reaches this route in buying mode (after a payment) and
 * keeps the screen it had.
 */
export default function OrdersRoute() {
  const isClosetLayout = useIsClosetLayout();
  return isClosetLayout ? <LegacyOrdersScreen /> : <StoreOrdersScreen />;
}
