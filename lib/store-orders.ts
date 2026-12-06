import { deltaPercent } from "@/lib/earnings-period";
import { MY_ORDER_FIELDS, type MyOrder } from "@/lib/my-orders";
import { supabase } from "@/lib/supabase";
import type { Order, OrderStatus } from "@/lib/types/database";
import dayjs from "dayjs";

/**
 * Store orders (Seller view): the same order model and wording as My Orders →
 * Selling, plus what a store also shows — quantity and the offer code the
 * buyer used — and the status filters and weekly numbers the store screens
 * are built on. Card and row wording lives in components/store-orders. No
 * React here.
 */

export type StoreOrder = MyOrder &
  Pick<Order, "quantity" | "offer_code_text" | "offer_discount_percent" | "offer_discount_amount" | "offer_source" | "platform_offer_discount">;

const STORE_ORDER_FIELDS = `${MY_ORDER_FIELDS}, quantity, offer_code_text, offer_discount_percent, offer_discount_amount, offer_source`;
// platform_offer_discount only exists once 072 is applied; asked for first,
// dropped if the database doesn't have it yet.
const STORE_ORDER_FIELDS_072 = `${STORE_ORDER_FIELDS}, platform_offer_discount`;

// Stores sell far more than closets; this matches what the old Orders tab loaded.
const LIMIT = 1000;

/** Every order for the store's listings, newest first. null when the request fails. */
export async function fetchStoreOrders(sellerId: string): Promise<StoreOrder[] | null> {
  const load = (fields: string) =>
    supabase.from("orders").select(fields).eq("seller_id", sellerId).order("created_at", { ascending: false }).limit(LIMIT);
  let { data, error } = await load(STORE_ORDER_FIELDS_072);
  // 42703 = undefined column: 072 isn't applied yet.
  if (error?.code === "42703") ({ data, error } = await load(STORE_ORDER_FIELDS));
  if (error) {
    console.error("Store orders load failed:", error);
    return null;
  }
  return data as unknown as StoreOrder[];
}

export type StoreOrderFilter = "all" | Extract<OrderStatus, "pending" | "processing" | "completed" | "refund_requested" | "cancelled" | "refunded">;

/** The Orders tab's status chips, in the order a store works through them. */
export const STORE_ORDER_FILTERS: { value: StoreOrderFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "completed", label: "Completed" },
  { value: "refund_requested", label: "Refund requested" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
];

export function isStoreOrderFilter(value: unknown): value is StoreOrderFilter {
  return STORE_ORDER_FILTERS.some((filter) => filter.value === value);
}

export function matchesFilter(order: StoreOrder, filter: StoreOrderFilter): boolean {
  return filter === "all" || order.status === filter;
}

/** How many orders sit behind each chip. */
export function countByFilter(orders: StoreOrder[]): Record<StoreOrderFilter, number> {
  const counts = Object.fromEntries(STORE_ORDER_FILTERS.map(({ value }) => [value, 0])) as Record<StoreOrderFilter, number>;
  counts.all = orders.length;
  for (const order of orders) {
    if (order.status in counts) counts[order.status as StoreOrderFilter] += 1;
  }
  return counts;
}

export interface WeeklySales {
  /** Net per day, Monday to Sunday. */
  values: number[];
  labels: string[];
  /** Today's bar. */
  highlightIndex: number;
  total: number;
  orderCount: number;
  /** Whole percent against last week; null when last week sold nothing. */
  delta: number | null;
}

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const NOT_A_SALE = new Set(["cancelled", "refunded"]);

/**
 * This week's net per day (Monday first) and growth against last week.
 * Cancelled and refunded orders earned nothing, so they are left out.
 */
export function weeklySales(orders: Pick<StoreOrder, "status" | "created_at" | "sellers_earning">[], now: Date = new Date()): WeeklySales {
  const today = dayjs(now);
  const monday = today.startOf("day").subtract((today.day() + 6) % 7, "day");
  const lastMonday = monday.subtract(7, "day");
  const values = [0, 0, 0, 0, 0, 0, 0];
  let orderCount = 0;
  let lastWeek = 0;

  for (const order of orders) {
    if (NOT_A_SALE.has(order.status)) continue;
    const created = dayjs(order.created_at);
    const net = Number(order.sellers_earning) || 0;
    const index = created.diff(monday, "day");
    if (!created.isBefore(monday) && index < 7) {
      values[index] += net;
      orderCount += 1;
    } else if (!created.isBefore(lastMonday) && created.isBefore(monday)) {
      lastWeek += net;
    }
  }

  const total = values.reduce((sum, value) => sum + value, 0);
  return {
    values,
    labels: DAY_LETTERS,
    highlightIndex: today.diff(monday, "day"),
    total,
    orderCount,
    delta: deltaPercent(total, lastWeek),
  };
}
