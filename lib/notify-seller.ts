import { supabase } from "@/lib/supabase";

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? "https://thriftverse.shop";

/**
 * Ask the website to push the seller about an order just placed in the app
 * (cash on delivery or ThriftCoin). The in-app notification is written by the
 * database (migration 090); the phone push needs the server's Expo sender.
 * Fire and forget: the order is already placed, so a failure here is only
 * logged and never reaches the buyer. Safe to call twice — the server
 * pushes once per order.
 */
export async function notifySellerOfOrder(orderId: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    const res = await fetch(`${WEB_URL}/api/orders/notify-seller`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId }),
    });
    if (!res.ok) console.warn("notifySellerOfOrder: server answered", res.status);
  } catch (error) {
    console.warn("notifySellerOfOrder failed:", error);
  }
}
