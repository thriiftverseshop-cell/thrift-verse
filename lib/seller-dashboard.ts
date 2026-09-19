import { getOrdersBySeller } from "@/lib/database-helpers";
import dayjs from "dayjs";

/**
 * Data for the store dashboard on Home (components/seller-home). Moved out of
 * app/(tabs)/home.tsx unchanged; no React here.
 */

export interface SellerDashboardOrder {
  id: string;
  short_id?: string;
  buyer_name: string;
  amount: number;
  earnings: number;
  shipping_fee: number;
  status: string;
  created_at: string;
  product?: { id: string; title: string; cover_image: string } | null;
}

export interface WeeklySales {
  data: number[];
  labels: string[];
  total: number;
  lastWeekTotal: number;
  growthPercent: number;
  highlightIndex: number;
}

export interface SellerDashboard {
  recentOrders: SellerDashboardOrder[];
  weekly: WeeklySales;
}

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const RECENT_ORDER_COUNT = 3;

/** Zeroed Mon–Sun week with today highlighted, shown before orders load. */
export function emptySellerDashboard(): SellerDashboard {
  const day = dayjs().day();
  return {
    recentOrders: [],
    weekly: {
      data: [0, 0, 0, 0, 0, 0, 0],
      labels: DAY_LETTERS,
      total: 0,
      lastWeekTotal: 0,
      growthPercent: 0,
      highlightIndex: day === 0 ? 6 : day - 1,
    },
  };
}

const NOT_A_SALE = new Set(["cancelled", "refunded"]);

/**
 * This week's earnings per day (Mon–Sun) and growth against last week.
 * Cancelled and refunded orders earned nothing, so they are left out.
 */
export function calculateWeeklySales(allOrders: SellerDashboardOrder[]): WeeklySales {
  const orders = allOrders.filter((order) => !NOT_A_SALE.has(order.status));
  const today = dayjs();
  const startOfWeek = today.startOf("week").add(1, "day"); // Monday
  const data: number[] = [];
  let highlightIndex = 0;

  for (let i = 0; i < 7; i++) {
    const date = startOfWeek.add(i, "day");
    if (date.isSame(today, "day")) highlightIndex = i;
    data.push(
      orders
        .filter((o) => dayjs(o.created_at).isSame(date, "day"))
        .reduce((sum, o) => sum + (o.earnings || 0), 0),
    );
  }
  const total = data.reduce((sum, value) => sum + value, 0);

  const lastWeekStart = startOfWeek.subtract(7, "day");
  const lastWeekEnd = startOfWeek.subtract(1, "day");
  const lastWeekTotal = orders
    .filter((o) => {
      const d = dayjs(o.created_at);
      return d.isAfter(lastWeekStart.subtract(1, "second")) && d.isBefore(lastWeekEnd.add(1, "day"));
    })
    .reduce((sum, o) => sum + (o.earnings || 0), 0);

  const growthPercent =
    lastWeekTotal > 0 ? Math.round(((total - lastWeekTotal) / lastWeekTotal) * 100) : total > 0 ? 100 : 0;

  return { data, labels: DAY_LETTERS, total, lastWeekTotal, growthPercent, highlightIndex };
}

/**
 * Recent orders and the weekly chart, from real orders only. (A past fallback
 * showed out_of_stock products as fake orders — that surfaced sold-out items
 * as orders in the dashboard.) null when the request fails.
 */
export async function fetchSellerDashboard(sellerId: string): Promise<SellerDashboard | null> {
  try {
    const result = await getOrdersBySeller(sellerId);
    const orders: SellerDashboardOrder[] = (result.success ? result.data : []).map((order: any) => {
      const shippingFee = order.shipping_fee || 0;
      return {
        id: order.id,
        short_id: order.short_id,
        buyer_name: order.buyer_name,
        amount: order.amount || 0,
        // What the seller nets after the platform fee — the same figure as Earnings.
        earnings: order.sellers_earning ?? (order.amount || 0) - shippingFee,
        shipping_fee: shippingFee,
        status: order.status,
        created_at: order.created_at,
        product: order.product,
      };
    });
    return { recentOrders: orders.slice(0, RECENT_ORDER_COUNT), weekly: calculateWeeklySales(orders) };
  } catch (error) {
    console.error("Error loading home data:", error);
    return null;
  }
}
