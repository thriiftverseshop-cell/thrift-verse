import { formatRupees } from "@/lib/format-currency";
import { paymentMethodLabel } from "@/lib/payment-method";
import { courierNote, orderStage, shipByLabel } from "@/lib/order-progress";
import type { OrderDetail } from "@/lib/types/order";

/**
 * What the order detail screens say, for the buyer and the seller of the same
 * order: the status hero, courier wording, and the money breakdown. No React.
 */

export type OrderRole = "buyer" | "seller";
export type Tone = "info" | "success" | "warning" | "error" | "neutral";

export interface OrderHeadline {
  badge: { label: string; tone: Tone };
  title: string;
  note: string;
  /** Index on the 4-step strip, or null when the strip doesn't apply (cancelled, refunds). */
  step: number | null;
}

type Headlined = Pick<OrderDetail, "type" | "status" | "ncm" | "createdAt" | "completedAt" | "updatedAt" | "cancellation" | "buyer" | "payment">;

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";

export function orderHeadline(order: Headlined, role: OrderRole, now: Date = new Date()): OrderHeadline {
  if (order.type !== "order") {
    return { badge: { label: "Sold", tone: "neutral" }, title: "Listing sale", note: "Recorded before orders were tracked.", step: null };
  }
  const stage = orderStage({ status: order.status, ncm_delivery_status: order.ncm?.deliveryStatus ?? null });
  const seller = role === "seller";
  const firstName = order.buyer.name?.split(" ")[0] || "the buyer";

  switch (stage) {
    case "placed": {
      if (!seller) return { badge: { label: "Placed", tone: "neutral" }, title: "The seller is getting it ready", note: `Ordered ${date(order.createdAt)}. You'll see tracking once it's with the courier.`, step: 1 };
      const due = shipByLabel(order.createdAt, now);
      return {
        badge: { label: due.label, tone: due.overdue ? "error" : "warning" },
        title: due.overdue ? "Shipping is overdue" : "Pack it and send it to NCM",
        note: "Sellers ship within 3 business days of the order.",
        step: 1,
      };
    }
    case "handed_over":
      return seller
        ? { badge: { label: "Drop at NCM", tone: "info" }, title: "Drop it at your NCM branch", note: "Take the parcel to the pickup branch you chose — NCM delivers it from there.", step: 2 }
        : { badge: { label: "Packed", tone: "info" }, title: "Packed and heading to NCM", note: "The seller drops it at an NCM branch next.", step: 2 };
    case "in_transit":
      return seller
        ? { badge: { label: "In transit", tone: "info" }, title: `On its way to ${firstName}`, note: `NCM: ${courierNote(order.ncm?.deliveryStatus ?? null)}.`, step: 3 }
        : { badge: { label: "Shipped", tone: "info" }, title: "On its way", note: `Your parcel is ${courierNote(order.ncm?.deliveryStatus ?? null)}.`, step: 3 };
    case "delivered":
      return seller
        ? { badge: { label: "Delivered", tone: "success" }, title: `Delivered — you earned ${formatRupees(order.payment.sellersEarning)}`, note: `Delivered ${date(order.completedAt ?? order.updatedAt)}.`, step: 4 }
        : { badge: { label: "Delivered", tone: "success" }, title: "Delivered", note: `Arrived ${date(order.completedAt ?? order.updatedAt)}. Enjoy your find.`, step: 4 };
    case "refund_requested":
      return { badge: { label: "Refund requested", tone: "warning" }, title: seller ? `${firstName} asked for a refund` : "Your refund request is in", note: "Our team reviews every request.", step: null };
    case "refunded":
      return { badge: { label: "Refunded", tone: "neutral" }, title: "Refunded", note: "This order was refunded.", step: null };
    case "cancelled": {
      const byBuyer = order.cancellation?.cancelledBy === "buyer";
      const title = seller ? (byBuyer ? "Cancelled by the buyer" : "Order cancelled") : byBuyer ? "You cancelled this order" : "Order cancelled";
      return { badge: { label: "Cancelled", tone: "error" }, title, note: `Cancelled ${date(order.cancellation?.cancelledAt ?? order.updatedAt)}.`, step: null };
    }
  }
}

/** Buyer-friendly courier milestones; sellers see NCM's own words. */
const BUYER_COURIER_LABELS: Record<string, string> = {
  "Pickup Order Created": "Order placed with courier",
  "Drop off Order Created": "Order placed with courier",
  "Sent for Pickup": "Courier collecting from seller",
  "Pickup Complete": "Picked up from seller",
  "In Transit": "In transit",
  Arrived: "Arrived at your local branch",
  "Sent for Delivery": "Out for delivery",
  Delivered: "Delivered",
  Returned: "Returned to seller",
  Cancelled: "Cancelled",
};

export function courierLabel(status: string, role: OrderRole): string {
  return role === "buyer" ? (BUYER_COURIER_LABELS[status] ?? status) : status;
}

export interface MoneyRow {
  label: string;
  value: string;
  tone?: "default" | "success";
  struck?: string;
}

/**
 * Thriftverse paid this order's discount: a Thriftverse offer (072) or an
 * admin promo code. The seller is paid on the full price either way.
 */
export function platformFunded(payment: Pick<OrderDetail["payment"], "platformOfferDiscount" | "offerSource">): boolean {
  return (payment.platformOfferDiscount ?? 0) > 0 || payment.offerSource === "admin";
}

export const PLATFORM_DISCOUNT_NOTE = "Thriftverse discount — paid by Thriftverse, you're paid on full price";

export interface OrderMoney {
  rows: MoneyRow[];
  totalLabel: string;
  total: string;
  /** A line above the total — the seller's "paid by Thriftverse" note. */
  note?: string;
}

/**
 * The money card. Buyers end on what they paid (or pay on delivery); sellers
 * end on what they earn.
 */
export function orderMoney(order: Pick<OrderDetail, "payment" | "shipping" | "paidWithThriftcoin" | "thriftcoinSpent">, role: OrderRole): OrderMoney {
  const { payment, shipping } = order;
  const rows: MoneyRow[] = [{ label: "Subtotal", value: formatRupees(payment.subtotal) }];
  const thriftverseOffer = payment.platformOfferDiscount ?? 0;
  // The rate saved on the order (085), so a later fee change never relabels it.
  const feeLabel = payment.platformFeePercent != null ? `Thriftverse fee · ${Number(payment.platformFeePercent)}%` : "Thriftverse fee";

  // Seller: items → fee → earnings. Delivery isn't theirs (it goes to NCM), so
  // it stays out of this sum and shows on the payment card instead.
  if (role === "seller") {
    if (platformFunded(payment)) {
      // Thriftverse pays the discount, so it isn't taken off the seller's
      // items; only the fee on the full price is.
      const covered = thriftverseOffer + payment.offerDiscountAmount;
      if (covered > 0) rows.push({ label: "Thriftverse discount", value: formatRupees(covered) });
      const fee = Math.round(payment.subtotal - payment.sellersEarning);
      if (fee > 0) rows.push({ label: feeLabel, value: `− ${formatRupees(fee)}` });
      return { rows, totalLabel: "You earn", total: formatRupees(payment.sellersEarning), note: PLATFORM_DISCOUNT_NOTE };
    }
    if (payment.offerDiscountAmount > 0) {
      rows.push({ label: `Discount${payment.offerCode ? ` · ${payment.offerCode}` : ""}`, value: `− ${formatRupees(payment.offerDiscountAmount)}`, tone: "success" });
    }
    const fee = Math.round(payment.discountedSubtotal - payment.sellersEarning);
    if (fee > 0) rows.push({ label: feeLabel, value: `− ${formatRupees(fee)}` });
    return { rows, totalLabel: "You earn", total: formatRupees(payment.sellersEarning) };
  }

  if (payment.offerDiscountAmount > 0) {
    rows.push({ label: `Discount${payment.offerCode ? ` · ${payment.offerCode}` : ""}`, value: `− ${formatRupees(payment.offerDiscountAmount)}`, tone: "success" });
  }
  if (thriftverseOffer > 0) {
    rows.push({ label: "Thriftverse offer", value: `− ${formatRupees(thriftverseOffer)}`, tone: "success" });
  }

  rows.push(
    shipping.deliveryDiscount > 0
      ? { label: "Delivery", value: "FREE", tone: "success", struck: formatRupees(shipping.deliveryDiscount) }
      : { label: "Delivery", value: formatRupees(shipping.fee) },
  );
  if (order.paidWithThriftcoin) rows.push({ label: "Paid with Thrift Coins", value: `${order.thriftcoinSpent.toLocaleString()} coins` });
  const cod = /cod|cash/i.test(payment.method || "") && !order.paidWithThriftcoin;
  return { rows, totalLabel: cod ? "To pay on delivery" : "Paid", total: formatRupees(payment.total) };
}

/** "#TV1024" whether or not the stored code already has the hash. */
export function displayOrderCode(code: string): string {
  return code.startsWith("#") ? code : `#${code}`;
}


/** "Home delivery · NCM" / "Branch pickup · NCM". */
export function deliveryMethodLabel(method: string): string {
  if (method === "home") return "Home delivery · NCM";
  if (method === "branch") return "Branch pickup · NCM";
  return method;
}

/** "Milan Chowk, Butwal, Rupandehi" — empty parts dropped. */
export function addressLine(address: OrderDetail["shipping"]["address"]): string {
  return address ? [address.street, address.city, address.district].filter(Boolean).join(", ") : "";
}

/** "eSewa", "Cash on Delivery", "Thrift Coins". */
export function paymentLabel(order: Pick<OrderDetail, "payment" | "paidWithThriftcoin">): string {
  return order.paidWithThriftcoin ? "Thrift Coins" : paymentMethodLabel(order.payment.method);
}

/** "Transaction ABC123", or "" when there isn't a real one. */
export function transactionLine(code: string | null): string {
  return code && code !== "N/A" ? `Transaction ${code}` : "";
}
