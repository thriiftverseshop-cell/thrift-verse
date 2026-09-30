import { useOrderPlaced } from "@/hooks/useOrderPlaced";
import type { OrderDetail } from "@/lib/types/order";
import React from "react";
import { OrderPlaced } from "../OrderPlaced";

/** The receipt right after checkout (`/purchase/[id]?from=checkout`). */
export function OrderPlacedScreen({ order }: { order: OrderDetail }) {
  const placed = useOrderPlaced(order);
  return <OrderPlaced order={order} {...placed} />;
}
