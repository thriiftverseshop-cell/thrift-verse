import type { StatusTone } from "@/components/_atomic/atoms";
import { supabase } from "@/lib/supabase";
import type { PaymentRequest, PaymentRequestStatus, ProfileRevenue } from "@/lib/types/database";

/**
 * Seller money (migration 046): the period summary behind Earnings and
 * Performance, withdrawal requests, and the two balance writes — both done in
 * the database so they can't race. Every figure is what the seller nets after
 * the platform fee (orders.sellers_earning). No React here.
 */

export interface EarningsSeriesPoint {
  /** Nepal day, "2026-09-01". */
  day: string;
  net: number;
  orders: number;
}

export interface EarningsTopProduct {
  product_id: string;
  title: string;
  cover_image: string | null;
  qty: number;
  net: number;
}

export interface SellerEarningsSummary {
  totals: {
    /** Item sales after discounts, before the fee. */
    gross: number;
    fees: number;
    net: number;
    refunds: number;
    order_count: number;
    items_sold: number;
    /** Net per order. */
    aov: number;
    /** Net of delivered orders. */
    earned_net: number;
    /** Net of orders still on their way. */
    ongoing_net: number;
  };
  /** The same length of time just before the period. */
  previous: { net: number; order_count: number };
  series: EarningsSeriesPoint[];
  top_products: EarningsTopProduct[];
}

export type Payout = Pick<
  PaymentRequest,
  | "id"
  | "amount"
  | "status"
  | "notes"
  | "admin_notes"
  | "payment_method"
  | "transaction_id"
  | "created_at"
  | "processed_at"
  | "released_at"
>;

const PAYOUT_FIELDS =
  "id, amount, status, notes, admin_notes, payment_method, transaction_id, created_at, processed_at, released_at";

const LIMIT = 100;

export const PAYOUT_BADGE: Record<PaymentRequestStatus, { label: string; tone: StatusTone }> = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Approved", tone: "info" },
  released: { label: "Released", tone: "success" },
  rejected: { label: "Rejected", tone: "error" },
};

/** What a withdrawal is waiting on, in a sentence. */
export const PAYOUT_NOTE: Record<PaymentRequestStatus, string> = {
  pending: "We're reviewing your request.",
  approved: "Approved — the money is on its way to your eSewa.",
  released: "Sent to your eSewa.",
  rejected: "This request was declined and the amount went back to your balance.",
};

export type WithdrawErrorCode =
  | "NOT_SIGNED_IN"
  | "AMOUNT_OUT_OF_RANGE"
  | "PAYMENT_METHOD_MISSING"
  | "INSUFFICIENT_BALANCE"
  | "UNKNOWN";

export const WITHDRAW_ERROR_COPY: Record<WithdrawErrorCode, string> = {
  NOT_SIGNED_IN: "Sign in again to withdraw.",
  AMOUNT_OUT_OF_RANGE: "Withdraw between Rs 100 and Rs 50,000 at a time.",
  PAYMENT_METHOD_MISSING: "Add your eSewa details before withdrawing.",
  INSUFFICIENT_BALANCE: "That's more than your available balance.",
  UNKNOWN: "We couldn't send your request. Please try again.",
};

const WITHDRAW_CODES: WithdrawErrorCode[] = [
  "NOT_SIGNED_IN",
  "AMOUNT_OUT_OF_RANGE",
  "PAYMENT_METHOD_MISSING",
  "INSUFFICIENT_BALANCE",
];

/** The smallest amount a seller can withdraw — mirrored in request_withdrawal. */
export const MIN_WITHDRAWAL = 100;

/** Totals, daily series, previous period and top products for orders created in [from, to). */
export async function fetchSellerEarningsSummary(from: Date, to: Date): Promise<SellerEarningsSummary | null> {
  const { data, error } = await supabase.rpc("get_seller_earnings_summary", {
    p_from: from.toISOString(),
    p_to: to.toISOString(),
  });
  if (error || !data) {
    console.error("Earnings summary load failed:", error);
    return null;
  }
  return data as SellerEarningsSummary;
}

/** The seller's withdrawal requests, newest first. */
export async function fetchPayouts(userId: string): Promise<Payout[] | null> {
  const { data, error } = await supabase
    .from("payment_requests")
    .select(PAYOUT_FIELDS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) {
    console.error("Payouts load failed:", error);
    return null;
  }
  return data as unknown as Payout[];
}

/** One withdrawal request; null when it can't be loaded, undefined when there's no such request. */
export async function fetchPayout(id: string): Promise<Payout | null | undefined> {
  const { data, error } = await supabase.from("payment_requests").select(PAYOUT_FIELDS).eq("id", id).maybeSingle();
  if (error) {
    console.error("Payout load failed:", error);
    return null;
  }
  return (data as unknown as Payout | null) ?? undefined;
}

export type WithdrawResult =
  | { ok: true; requestId: string; revenue: ProfileRevenue }
  | { ok: false; code: WithdrawErrorCode };

/** Files a withdrawal and takes it off the available balance, atomically. */
export async function requestWithdrawal(amount: number, note: string): Promise<WithdrawResult> {
  const { data, error } = await supabase.rpc("request_withdrawal", { p_amount: amount, p_note: note || null });
  if (error || !data) {
    console.error("Withdrawal request failed:", error);
    const code = WITHDRAW_CODES.find((known) => error?.message?.includes(known)) ?? "UNKNOWN";
    return { ok: false, code };
  }
  const result = data as { request_id: string; revenue: ProfileRevenue };
  return { ok: true, requestId: result.request_id, revenue: result.revenue };
}

/**
 * Adds a just-shipped order's net to the seller's pending balance — once, however
 * many times it's called. null when the credit couldn't be made.
 */
export async function addPendingRevenue(orderId: string): Promise<ProfileRevenue | null> {
  const { data, error } = await supabase.rpc("seller_revenue_add_pending", { p_order_id: orderId });
  if (error) {
    console.error("Pending revenue credit failed:", error);
    return null;
  }
  return data as ProfileRevenue;
}

/** How many sales a seller has: `sold` delivered, `sales` every order that wasn't cancelled. */
export async function fetchSellerSalesCounts(sellerId: string): Promise<{ sold: number; sales: number } | null> {
  const [sold, sales] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("seller_id", sellerId).eq("status", "completed"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("seller_id", sellerId).neq("status", "cancelled"),
  ]);
  if (sold.error || sales.error) {
    console.error("Sales count load failed:", sold.error ?? sales.error);
    return null;
  }
  return { sold: sold.count ?? 0, sales: sales.count ?? 0 };
}

/** The balance with every number present — profiles.revenue can be null or partial. */
export function revenueOf(revenue: Partial<ProfileRevenue> | null | undefined): ProfileRevenue {
  return {
    pendingAmount: Number(revenue?.pendingAmount) || 0,
    confirmedAmount: Number(revenue?.confirmedAmount) || 0,
    withdrawnAmount: Number(revenue?.withdrawnAmount) || 0,
    withdrawalHistory: revenue?.withdrawalHistory ?? [],
  };
}
