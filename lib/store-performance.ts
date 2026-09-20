import { deltaPercent, MORE_PERIODS, QUICK_PERIODS, type EarningsPeriod, type PeriodRange } from "@/lib/earnings-period";
import type { EarningsSeriesPoint, EarningsTopProduct, SellerEarningsSummary } from "@/lib/seller-earnings";
import type { StoreOrder } from "@/lib/store-orders";
import dayjs from "dayjs";

/**
 * Store Performance (Seller view), worked out on the device from the store's
 * orders. Closets get the same numbers from get_seller_earnings_summary
 * (migration 046); stores can't rely on that RPC yet, so this returns the same
 * shape and the closet pieces (RevenueHero, DayRow, TopProductRow) render it
 * unchanged. Only completed orders count as sales, and every figure is what
 * the store nets after the platform fee (orders.sellers_earning). No React here.
 */

export type StoreSalesOrder = Pick<
  StoreOrder,
  "id" | "status" | "created_at" | "sellers_earning" | "platform_earnings" | "quantity" | "product" | "order_items"
>;

/** A best seller. Line items carry no product id, so those can't open a product page. */
export interface StoreTopProduct extends Omit<EarningsTopProduct, "product_id"> {
  /** Stable React key: the product id, or the line item's name. */
  key: string;
  product_id: string | null;
}

export type StoreSalesSummary = Omit<SellerEarningsSummary, "top_products"> & {
  /** Every product sold in the period, best earner first. */
  top_products: StoreTopProduct[];
};

// Nepal has no daylight saving, so its day is always UTC+05:45.
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The Nepal calendar day an instant falls on, "2026-09-08" — the RPC's day. */
export function nepalDay(at: Date | string): string {
  return new Date(new Date(at).getTime() + NEPAL_OFFSET_MS).toISOString().slice(0, 10);
}

export function isEarningsPeriod(value: unknown): value is EarningsPeriod {
  return [...QUICK_PERIODS, ...MORE_PERIODS].some((option) => option.value === value);
}

interface SaleLine {
  key: string | null;
  product_id: string | null;
  title: string;
  cover_image: string | null;
  qty: number;
  net: number;
}

/**
 * What one order sold. A single-product order is its product × quantity; a
 * multi-item order's line items share its net by quantity (line prices aren't
 * loaded, so this is close rather than exact).
 */
function saleLines(order: StoreSalesOrder, net: number): SaleLine[] {
  const items = order.order_items ?? [];
  if (order.product || items.length === 0) {
    const product = order.product;
    return [
      {
        key: product?.id ?? null,
        product_id: product?.id ?? null,
        title: product?.title ?? "Order",
        cover_image: product?.cover_image ?? null,
        qty: Number(order.quantity) || 1,
        net,
      },
    ];
  }
  const pieces = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  return items.map((item) => {
    const qty = Number(item.quantity) || 1;
    return {
      key: `item:${item.product_name}`,
      product_id: null,
      title: item.product_name,
      cover_image: item.cover_image ?? null,
      qty,
      net: (net * qty) / pieces,
    };
  });
}

function inRange(order: StoreSalesOrder, from: number, to: number): boolean {
  const at = new Date(order.created_at).getTime();
  return at >= from && at < to;
}

/** One zeroed point per Nepal day from `from` up to (not including) `to`. */
function emptySeries(from: Date, to: Date): EarningsSeriesPoint[] {
  const first = Date.parse(nepalDay(from));
  const last = Date.parse(nepalDay(new Date(to.getTime() - 1)));
  const series: EarningsSeriesPoint[] = [];
  for (let day = first; day <= last; day += DAY_MS) {
    series.push({ day: new Date(day).toISOString().slice(0, 10), net: 0, orders: 0 });
  }
  return series;
}

/**
 * Totals, daily series, previous period and best sellers for completed orders
 * created in [range.from, range.to). The previous period is the same length
 * of time just before.
 */
export function summarizeStoreSales(orders: StoreSalesOrder[], range: Pick<PeriodRange, "from" | "to">): StoreSalesSummary {
  const from = range.from.getTime();
  const to = range.to.getTime();
  const sales = orders.filter((order) => order.status === "completed");
  const current = sales.filter((order) => inRange(order, from, to));
  const previous = sales.filter((order) => inRange(order, from - (to - from), from));

  const series = emptySeries(range.from, range.to);
  const byDay = new Map(series.map((point) => [point.day, point]));
  const products = new Map<string, StoreTopProduct>();
  let net = 0;
  let fees = 0;
  let itemsSold = 0;

  for (const order of current) {
    const orderNet = Number(order.sellers_earning) || 0;
    net += orderNet;
    fees += Number(order.platform_earnings) || 0;
    const point = byDay.get(nepalDay(order.created_at));
    if (point) {
      point.net += orderNet;
      point.orders += 1;
    }
    for (const line of saleLines(order, orderNet)) {
      itemsSold += line.qty;
      if (!line.key) continue;
      const known = products.get(line.key);
      if (known) {
        known.qty += line.qty;
        known.net += line.net;
      } else {
        products.set(line.key, { key: line.key, product_id: line.product_id, title: line.title, cover_image: line.cover_image, qty: line.qty, net: line.net });
      }
    }
  }

  return {
    totals: {
      // Derived: item sales before the fee = what the store netted + the fee.
      gross: net + fees,
      fees,
      net,
      // Refunded orders never completed, so they aren't sales here to take back.
      refunds: 0,
      order_count: current.length,
      items_sold: itemsSold,
      aov: current.length > 0 ? net / current.length : 0,
      // Every counted order is completed: all of it is earned, none on its way.
      earned_net: net,
      ongoing_net: 0,
    },
    previous: {
      net: previous.reduce((sum, order) => sum + (Number(order.sellers_earning) || 0), 0),
      order_count: previous.length,
    },
    series,
    top_products: [...products.values()].sort((a, b) => b.net - a.net || b.qty - a.qty),
  };
}

export type InsightTone = "success" | "warning" | "info" | "neutral";

export interface GrowthInsight {
  tone: InsightTone;
  message: string;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The weekday that netted the most across the series; null when nothing sold. */
function bestWeekday(series: EarningsSeriesPoint[]): string | null {
  const totals = [0, 0, 0, 0, 0, 0, 0];
  let sold = false;
  for (const point of series) {
    if (point.orders === 0) continue;
    sold = true;
    totals[dayjs(point.day).day()] += point.net;
  }
  if (!sold) return null;
  return WEEKDAYS[totals.indexOf(Math.max(...totals))];
}

/**
 * One line of advice under the numbers: nothing sold, strong growth (over
 * 20%), a dip (over 10%), or steady — each pointing at the best-selling day.
 */
export function buildInsight(series: EarningsSeriesPoint[], delta: number | null): GrowthInsight {
  const day = bestWeekday(series);
  if (!day) {
    return {
      tone: "neutral",
      // Sits under the "No sales in this period" empty state, so it doesn't repeat it.
      message: "List more pieces or share your store link to bring buyers in.",
    };
  }
  if (delta !== null && delta > 20) {
    return {
      tone: "success",
      message: `Revenue is up ${delta}% on the period before. ${day} is your strongest day, so list new pieces then.`,
    };
  }
  if (delta !== null && delta < -10) {
    return {
      tone: "warning",
      message: `Revenue is down ${Math.abs(delta)}% on the period before. ${day} still sells the most, so restock your popular pieces that day.`,
    };
  }
  return {
    tone: "info",
    message: `${day} is your top-earning day. List new pieces on ${day} evenings to reach more buyers.`,
  };
}

/** Whole percent against the period before; null with nothing to compare. */
export function salesDelta(summary: StoreSalesSummary): number | null {
  return deltaPercent(summary.totals.net, summary.previous.net);
}
