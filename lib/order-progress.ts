import type { OrderStatus } from "@/lib/types/database";

/**
 * Where an order is, for My Orders (Flow 01 G/G2). Orders have no packed /
 * shipped columns, so the stage comes from `status` plus the courier's
 * (NCM) last delivery status. No React here.
 */

export type OrderStage =
  | "placed" // pending — seller still has to hand it to the courier
  | "handed_over" // sent to NCM, seller still has to drop it at the branch
  | "in_transit" // with NCM, on its way
  | "delivered"
  | "refund_requested"
  | "refunded"
  | "cancelled";

export interface OrderProgressInput {
  status: OrderStatus | string;
  ncm_delivery_status: string | null;
}

export const BUYING_STEPS = ["Placed", "Packed", "Shipped", "Delivered"];
export const SELLING_STEPS = ["Sold", "Pack", "Drop off", "Delivered"];

const BEFORE_PICKUP = new Set(["Pickup Order Created", "Drop off Order Created", "Sent for Pickup"]);
const ONGOING = new Set<OrderStage>(["placed", "handed_over", "in_transit", "refund_requested"]);

export function orderStage(order: OrderProgressInput): OrderStage {
  switch (order.status) {
    case "pending":
      return "placed";
    case "processing": {
      const courier = order.ncm_delivery_status;
      if (courier === "Delivered") return "delivered";
      return !courier || BEFORE_PICKUP.has(courier) ? "handed_over" : "in_transit";
    }
    case "completed":
      return "delivered";
    case "refund_requested":
    case "refunded":
    case "cancelled":
      return order.status;
    default:
      return "placed";
  }
}

/** Still needs attention — shown as a card, not in the history list. */
export function isOngoing(order: OrderProgressInput): boolean {
  return ONGOING.has(orderStage(order));
}

/** Index of the step in progress on the 4-step strip (4 = all done). */
export function stepIndex(stage: OrderStage): number {
  if (stage === "placed") return 1;
  if (stage === "handed_over") return 2;
  if (stage === "in_transit") return 3;
  return 4;
}

// Nepal's weekly holiday — not a shipping day.
const WEEKEND = new Set([6]);
const DAY = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Sellers ship within 3 business days of the order (constants/help-content). */
export function shipByDate(createdAt: string, businessDays = 3): Date {
  const date = new Date(createdAt);
  let added = 0;
  while (added < businessDays) {
    date.setTime(date.getTime() + DAY);
    if (!WEEKEND.has(date.getDay())) added += 1;
  }
  return date;
}

/**
 * A buyer's delivery estimate: the seller's ship-by date plus NCM's 2–3 day
 * delivery. An estimate only — there's no arrival field on orders.
 */
export function expectedDeliveryDate(createdAt: string, deliveryDays = 3): Date {
  const date = shipByDate(createdAt);
  date.setTime(date.getTime() + deliveryDays * DAY);
  return date;
}

/** "Ship by Sun", "Ship today", or "Overdue" for a pending sale. */
export function shipByLabel(createdAt: string, now: Date = new Date()): { label: string; overdue: boolean } {
  const due = shipByDate(createdAt);
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (today > dueDay) return { label: "Overdue", overdue: true };
  if (today === dueDay) return { label: "Ship today", overdue: false };
  return { label: `Ship by ${WEEKDAYS[due.getDay()]}`, overdue: false };
}

/** NCM's courier wording, for buyers. */
export function courierNote(ncmStatus: string | null): string {
  switch (ncmStatus) {
    case "Arrived":
      return "at your local branch";
    case "Sent for Delivery":
      return "out for delivery";
    case "Pickup Complete":
      return "picked up from the seller";
    default:
      return "in transit";
  }
}
