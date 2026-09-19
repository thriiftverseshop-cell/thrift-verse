import type { StatusTone } from "@/components/_atomic/atoms";
import { formatRupees } from "@/lib/format-currency";
import { type MyOrder, paymentNote, shortDate } from "@/lib/my-orders";
import { displayOrderCode } from "@/lib/order-detail-view";
import { courierNote, orderStage, shipByLabel, stepIndex } from "@/lib/order-progress";
import { daysAgoLabel } from "@/lib/relative-time";

/** Card and row wording for My Orders — what each order stage says to buyers and sellers. */

type Badge = { label: string; tone: StatusTone };

const FINISHED: Record<"delivered" | "refunded" | "cancelled", Badge & { verb: string }> = {
  delivered: { label: "Delivered", tone: "success", verb: "Delivered" },
  refunded: { label: "Refunded", tone: "neutral", verb: "Refunded" },
  cancelled: { label: "Cancelled", tone: "error", verb: "Cancelled" },
};

export function orderCode(order: MyOrder): string {
  return displayOrderCode(order.order_code ?? order.id.slice(0, 8).toUpperCase());
}

export function buyingCard(order: MyOrder) {
  const stage = orderStage(order);
  const seller = order.seller?.store_username ? `@${order.seller.store_username}` : order.seller?.name;
  const notes: Record<string, { badge: Badge; note: string }> = {
    placed: { badge: { label: "Placed", tone: "neutral" }, note: `ordered ${daysAgoLabel(order.created_at)}` },
    handed_over: { badge: { label: "Packed", tone: "info" }, note: "waiting for courier pickup" },
    in_transit: { badge: { label: "Shipped", tone: "info" }, note: courierNote(order.ncm_delivery_status) },
    refund_requested: { badge: { label: "Refund requested", tone: "warning" }, note: "we're reviewing your refund" },
  };
  const { badge, note } = notes[stage] ?? notes.placed;

  return {
    badge,
    meta: [formatRupees(order.amount), seller, note].filter(Boolean).join(" · "),
    current: stepIndex(stage),
    primaryLabel: stage === "placed" ? "View order" : stage === "refund_requested" ? "View refund" : "Track order",
  };
}

export function sellingCard(order: MyOrder, now: Date = new Date()) {
  const stage = orderStage(order);
  const shipBy = shipByLabel(order.created_at, now);
  const badges: Record<string, Badge> = {
    placed: { label: shipBy.label, tone: shipBy.overdue ? "error" : "warning" },
    handed_over: { label: "Awaiting pickup", tone: "info" },
    in_transit: { label: "In transit", tone: "info" },
    refund_requested: { label: "Refund requested", tone: "warning" },
  };
  const place = order.shipping_address?.district ?? order.shipping_address?.city;

  return {
    badge: badges[stage] ?? badges.placed,
    meta: [`Sold to ${order.buyer_name}`, place, formatRupees(order.amount), paymentNote(order)].filter(Boolean).join(" · "),
    current: stepIndex(stage),
    primaryLabel: stage === "placed" ? "Arrange pickup" : stage === "refund_requested" ? "Review refund" : "View order",
    buyerPhone: order.shipping_address?.phone,
  };
}

export function buyingHistory(order: MyOrder) {
  const stage = orderStage(order);
  const finished = FINISHED[stage as keyof typeof FINISHED] ?? FINISHED.delivered;
  const seller = order.seller?.store_username ? `@${order.seller.store_username}` : null;
  return {
    badge: { label: finished.label, tone: finished.tone },
    meta: [`${finished.verb} ${shortDate(order.completed_at ?? order.updated_at)}`, seller].filter(Boolean).join(" · "),
    amount: formatRupees(order.amount),
  };
}

export function sellingHistory(order: MyOrder) {
  const stage = orderStage(order);
  const earned = stage === "delivered";
  const finished = FINISHED[stage as keyof typeof FINISHED] ?? FINISHED.delivered;
  return {
    badge: earned ? { label: "Earned", tone: "success" as StatusTone } : { label: finished.label, tone: finished.tone },
    meta: `${finished.verb} ${shortDate(order.completed_at ?? order.updated_at)} · to ${order.buyer_name}`,
    amount: earned ? `+ ${formatRupees(order.sellers_earning)}` : formatRupees(order.amount),
    amountTone: earned ? ("success" as const) : ("ink" as const),
  };
}

/**
 * A sale as a money row (Earnings → Sales): what it netted, where it stands,
 * and the fee that came off — "Delivered Aug 12 · to Maya · eSewa paid · Rs 40 fee".
 */
export function salesRow(order: MyOrder) {
  const stage = orderStage(order);
  const fee = order.platform_earnings ? `${formatRupees(order.platform_earnings)} fee` : null;
  const net = `+ ${formatRupees(order.sellers_earning)}`;

  if (stage in FINISHED) {
    const row = sellingHistory(order);
    const earned = stage === "delivered";
    return { ...row, meta: [row.meta, paymentNote(order), earned ? fee : null].filter(Boolean).join(" · ") };
  }

  return {
    badge: sellingCard(order).badge,
    meta: [`Sold ${shortDate(order.created_at)} · to ${order.buyer_name}`, paymentNote(order), fee].filter(Boolean).join(" · "),
    amount: net,
    amountTone: "ink" as const,
  };
}
