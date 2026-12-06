import type { StatusTone } from "@/components/_atomic/atoms";
import { orderCode, sellingCard, sellingHistory } from "@/components/my-orders/orderCardModels";
import { formatRupees } from "@/lib/format-currency";
import { isOngoing } from "@/lib/order-progress";
import { daysAgoLabel } from "@/lib/relative-time";
import { STORE_ORDER_FILTERS, type StoreOrder, type StoreOrderFilter } from "@/lib/store-orders";

/**
 * What a store order says on the Seller-view screens. The stages and badges
 * are My Orders → Selling's (orderCardModels), so a closet and a store read
 * an order the same way; stores add the quantity and the offer used.
 */

type Badge = { label: string; tone: StatusTone };

/**
 * "SAVE10 · 10% off" — the offer the buyer used, or null. A discount
 * Thriftverse paid for (a Thriftverse offer or a promo code) says so: the
 * store is paid on the full price.
 */
export function offerNote(order: StoreOrder): string | null {
  if ((Number(order.platform_offer_discount) || 0) > 0 || (order.offer_source === "admin" && order.offer_discount_amount)) {
    return "Thriftverse discount · you're paid full price";
  }
  if (!order.offer_code_text || !order.offer_discount_amount) return null;
  const off = order.offer_discount_percent
    ? `${order.offer_discount_percent}% off`
    : `${formatRupees(order.offer_discount_amount)} off`;
  return `${order.offer_code_text} · ${off}`;
}

/** "Qty 2", only when more than one piece was bought. */
function quantityNote(order: StoreOrder): string | null {
  return order.quantity > 1 ? `Qty ${order.quantity}` : null;
}

/** An order as a compact row (Home's recent orders, finished orders): where it stands, when, and what it nets. */
export function storeOrderRow(order: StoreOrder): { badge: Badge; meta: string; amount: string; amountTone: "ink" | "success" } {
  if (isOngoing(order)) {
    return {
      badge: sellingCard(order).badge,
      meta: [orderCode(order), daysAgoLabel(order.created_at), `to ${order.buyer_name}`].join(" · "),
      amount: formatRupees(order.sellers_earning),
      amountTone: "ink",
    };
  }
  const history = sellingHistory(order);
  return {
    badge: history.badge,
    meta: [history.meta, quantityNote(order), offerNote(order)].filter(Boolean).join(" · "),
    amount: history.amount,
    amountTone: history.amountTone,
  };
}

/** An order still in progress, as an ActiveOrderCard: My Orders' card plus quantity and offer. */
export function storeOrderCard(order: StoreOrder, now: Date = new Date()) {
  const card = sellingCard(order, now);
  return { ...card, meta: [card.meta, quantityNote(order), offerNote(order)].filter(Boolean).join(" · ") };
}

/** Heading over the finished orders under a filter. */
export function finishedGroupLabel(filter: StoreOrderFilter): string {
  if (filter === "completed") return "Completed";
  if (filter === "cancelled") return "Cancelled";
  if (filter === "refunded") return "Refunded";
  return "Finished";
}

/** What an empty Orders tab says — for the whole store, or for one filter. */
export function emptyOrdersCopy(filter: StoreOrderFilter, hasNoOrders: boolean): { title: string; description: string } {
  if (hasNoOrders || filter === "all") {
    return {
      title: "No orders yet",
      description: "When customers buy your products, their orders show up here to manage and track.",
    };
  }
  const label = (STORE_ORDER_FILTERS.find((option) => option.value === filter)?.label ?? filter).toLowerCase();
  return { title: `No ${label} orders`, description: `You don't have any ${label} orders right now.` };
}
