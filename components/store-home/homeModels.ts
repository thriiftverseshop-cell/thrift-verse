import { orderCode } from "@/components/my-orders/orderCardModels";
import type { StoreOrder } from "@/lib/store-orders";

/** Orders that still need something from the seller, oldest first. */
const NEEDS_ACTION = new Set(["pending", "processing"]);

export interface ShipTask {
  orderId: string;
  /** "#TV1024" as the seller knows it. */
  reference: string;
  buyer: string;
  /** How long it has been waiting: "26 h", "3 d", "just now". */
  waiting: string;
  /** Pending means pack it; processing means it's booked and waiting on pickup. */
  action: "pack" | "pickup";
}

/** "26 h", "3 d", "12 min" — how long an order has gone unshipped. */
export function waitingFor(iso: string, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

/**
 * Today's work: the orders waiting on the seller, oldest first, because the
 * oldest is the one a buyer is about to ask about. Capped — this is a nudge on
 * Home, not the Orders screen.
 */
export function shipTasks(orders: StoreOrder[], limit = 2, now: number = Date.now()): ShipTask[] {
  return orders
    .filter((order) => NEEDS_ACTION.has(order.status))
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .slice(0, limit)
    .map((order) => ({
      orderId: order.id,
      reference: orderCode(order),
      buyer: order.buyer_name?.trim() || "A buyer",
      waiting: waitingFor(order.created_at, now),
      action: order.status === "pending" ? "pack" : "pickup",
    }));
}

/** How many orders are waiting on the seller at all — the "3 to ship" tile. */
export function toShipCount(orders: StoreOrder[]): number {
  return orders.filter((order) => NEEDS_ACTION.has(order.status)).length;
}

/** The longest anything has waited, for the line under that count. */
export function oldestWait(orders: StoreOrder[], now: number = Date.now()): string | null {
  const waiting = orders.filter((order) => NEEDS_ACTION.has(order.status));
  if (waiting.length === 0) return null;
  const oldest = waiting.reduce((old, order) =>
    new Date(order.created_at).getTime() < new Date(old.created_at).getTime() ? order : old,
  );
  return waitingFor(oldest.created_at, now);
}
