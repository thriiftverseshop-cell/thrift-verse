import { normalizePaymentMethod, PAYMENT_METHOD } from "@/lib/payment-method";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { supabase } from "@/lib/supabase";
import type { Order, OrderItem } from "@/lib/types/database";

/**
 * My Orders data (Flow 01 G/G2): orders you bought and orders for your
 * listings, with the product or line items for thumbnails. No React here.
 */

export type MyOrder = Pick<
  Order,
  | "id"
  | "order_code"
  | "status"
  | "amount"
  | "sellers_earning"
  | "platform_earnings"
  | "payment_method"
  | "buyer_name"
  | "ncm_delivery_status"
  | "created_at"
  | "updated_at"
  | "completed_at"
> & {
  paid_with_thriftcoin: boolean | null;
  shipping_address: { district?: string; city?: string; phone?: string } | null;
  seller: { id: string; name: string; store_username: string } | null;
  product: { id: string; title: string; cover_image: string | null } | null;
  order_items: Pick<OrderItem, "id" | "product_name" | "quantity" | "cover_image">[] | null;
};

/** The columns and joins behind MyOrder — store orders select these plus their own. */
export const MY_ORDER_FIELDS = [
  "id, order_code, status, amount, sellers_earning, platform_earnings, payment_method, paid_with_thriftcoin",
  "buyer_name, shipping_address, ncm_delivery_status, created_at, updated_at, completed_at",
  "seller:profiles!orders_seller_id_fkey(id, name, store_username)",
  "product:products!orders_product_id_fkey(id, title, cover_image)",
  "order_items(id, product_name, quantity, cover_image)",
].join(", ");

const LIMIT = 100;

/** An ilike pattern that matches `text` exactly: `_`, `%` and `\` lose their wildcard meaning. */
function literalLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Orders the signed-in buyer placed. Buyers are matched by email; ilike makes
 * it case-insensitive like the RLS policy (011). That policy isn't enough on
 * its own — a seller can also read their own sales — so the email is escaped
 * to match only itself (john_doe@ must not match johnXdoe@).
 */
export async function fetchBuyingOrders(email: string): Promise<MyOrder[] | null> {
  const { data, error } = await supabase
    .from("orders")
    .select(MY_ORDER_FIELDS)
    .ilike("buyer_email", literalLike(email))
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) {
    console.error("My Orders buying load failed:", error);
    return null;
  }
  return data as unknown as MyOrder[];
}

/** Orders for the signed-in seller's listings. */
export async function fetchSellingOrders(sellerId: string): Promise<MyOrder[] | null> {
  const { data, error } = await supabase
    .from("orders")
    .select(MY_ORDER_FIELDS)
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) {
    console.error("My Orders selling load failed:", error);
    return null;
  }
  return data as unknown as MyOrder[];
}

/** "Vintage Levi's Jacket +1 more". */
export function orderTitle(order: MyOrder): string {
  const items = order.order_items ?? [];
  if (items.length === 0) return order.product?.title ?? "Order";
  return items.length > 1 ? `${items[0].product_name} +${items.length - 1} more` : items[0].product_name;
}

/** Up to two photo URLs for the thumbnail stack. */
export function orderThumbs(order: MyOrder): string[] {
  const items = order.order_items ?? [];
  const paths = items.length > 0 ? items.map((item) => item.cover_image) : [order.product?.cover_image];
  return paths
    .filter((path): path is string => !!path)
    .slice(0, 2)
    .map(getProductImageUrl);
}

/** "eSewa paid", "Cash on delivery", "Paid with coins". */
export function paymentNote(order: MyOrder): string {
  if (order.paid_with_thriftcoin) return "Paid with coins";
  const method = normalizePaymentMethod(order.payment_method);
  if (method === PAYMENT_METHOD.COD) return "Cash on delivery";
  return method ? `${method} paid` : "Paid";
}

/** "Aug 12". */
export function shortDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
