import { NextRequest, NextResponse } from 'next/server';
import { sendPushNotification } from '@/lib/expo-push';
import { createServiceRoleClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// ============================================================
// Push the seller about an order placed in the app
// ============================================================
// App checkouts (cash on delivery, ThriftCoin) create the order through a
// database RPC, and migration 090's trigger adds the seller's in-app
// `new_order` notification. The database can't reach Expo, so right after
// checkout the app calls this route (Bearer = the buyer's session) and the
// seller's phone gets the same push a website order sends.
//
//   POST /api/orders/notify-seller   { "orderId": "<uuid>" }
//
// Only the order's buyer may call it, only within an hour of the order, and
// it pushes at most once per order (data.pushed_at on the notification).
// If 090 isn't applied yet, the notification row is written here instead.

const MAX_AGE_MS = 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface OrderRow {
  id: string;
  seller_id: string | null;
  product_id: string | null;
  buyer_user_id: string | null;
  buyer_email: string | null;
  buyer_name: string | null;
  quantity: number | null;
  amount: number;
  order_code: string | null;
  status: string | null;
  created_at: string;
}

function done(pushed: boolean, status = 200) {
  return NextResponse.json({ ok: status === 200, pushed }, { status });
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers
      .get('authorization')
      ?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) return done(false, 401);

    let orderId: unknown;
    try {
      orderId = ((await request.json()) as { orderId?: unknown }).orderId;
    } catch {
      return done(false, 400);
    }
    if (typeof orderId !== 'string' || !UUID.test(orderId)) {
      return done(false, 400);
    }

    const supabase = createServiceRoleClient();
    const {
      data: { user },
    } = await supabase.auth.getUser(token);
    if (!user) return done(false, 401);

    const { data: order } = await supabase
      .from('orders')
      .select(
        'id, seller_id, product_id, buyer_user_id, buyer_email, buyer_name, quantity, amount, order_code, status, created_at'
      )
      .eq('id', orderId)
      .maybeSingle<OrderRow>();
    if (!order?.seller_id) return done(false, 404);

    const isBuyer =
      order.buyer_user_id === user.id ||
      (!!user.email &&
        order.buyer_email?.toLowerCase() === user.email.toLowerCase());
    if (!isBuyer) return done(false, 403);
    if (order.seller_id === user.id) return done(false);
    if (Date.now() - new Date(order.created_at).getTime() > MAX_AGE_MS) {
      return done(false);
    }

    const [{ data: product }, { data: seller }] = await Promise.all([
      order.product_id
        ? supabase
            .from('products')
            .select('title')
            .eq('id', order.product_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from('profiles')
        .select('expo_push_tokens, config')
        .eq('id', order.seller_id)
        .maybeSingle(),
    ]);

    const productName = product?.title || 'Unknown product';
    const buyerName = order.buyer_name?.trim() || 'Someone';
    const amount = Number(order.amount).toLocaleString();
    const qtyInfo = (order.quantity ?? 1) > 1 ? `Qty: ${order.quantity} · ` : '';
    const title = `${buyerName} ordered ${productName}`;
    const body = `${qtyInfo}Rs.${amount} · ${order.order_code ?? ''}`;
    const pushedAt = new Date().toISOString();

    // The in-app row: 090's trigger normally wrote it already.
    const { data: rows } = await supabase
      .from('notifications')
      .select('id, data')
      .eq('user_id', order.seller_id)
      .eq('type', 'new_order')
      .eq('data->>order_id', order.id)
      .limit(1);
    const existing = rows?.[0] as
      | { id: string; data: Record<string, unknown> | null }
      | undefined;

    if (existing) {
      if (existing.data?.pushed_at) return done(false);
      // Claim the push: only the call that sets pushed_at goes on to send it.
      const { data: claimed } = await supabase
        .from('notifications')
        .update({ data: { ...(existing.data ?? {}), pushed_at: pushedAt } })
        .eq('id', existing.id)
        .is('data->>pushed_at', null)
        .select('id');
      if (!claimed?.length) return done(false);
    } else {
      await supabase.from('notifications').insert({
        user_id: order.seller_id,
        title,
        body,
        type: 'new_order',
        data: {
          href: `/order/${order.id}`,
          order_id: order.id,
          status: order.status ?? 'pending',
          product_title: productName,
          buyer_name: order.buyer_name,
          amount: String(order.amount),
          pushed_at: pushedAt,
        },
      });
    }

    // Same rule as website orders: a muted seller keeps the in-app row only.
    if (seller?.config?.notifications_muted) return done(false);
    const tokens: string[] = seller?.expo_push_tokens ?? [];
    if (tokens.length === 0) return done(false);

    await sendPushNotification({
      to: tokens,
      title,
      body,
      data: {
        order_id: order.id,
        status: order.status ?? 'pending',
        product_title: productName,
        buyer_name: order.buyer_name ?? '',
        amount: String(order.amount),
      },
    });
    return done(true);
  } catch (error) {
    console.error('orders/notify-seller: unexpected error', error);
    return done(false, 500);
  }
}
