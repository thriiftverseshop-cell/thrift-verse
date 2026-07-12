import { createServiceRoleClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

// ============================================================
// TEST-ONLY endpoint - force an order to "completed" and award ThriftCoin
// ============================================================
// Lets you exercise the order-completion + ThriftCoin reward flow without
// going through NCM delivery. It flips the order status to "completed" and
// calls the award_thriftcoin_for_order RPC (migration 018), which is
// idempotent - calling twice won't double-credit the buyer.
//
// Secured with the same NCM_WEBHOOK_SECRET. Accepts the order identifier as
// either our internal UUID (order_id) or the human order_code, via query
// params or JSON body.
//
// Example:
//   curl -X POST "https://<host>/api/test/complete-order?secret=$NCM_WEBHOOK_SECRET" \
//        -H "Content-Type: application/json" \
//        -d '{"order_code":"TV-ABC123"}'

async function completeOrder(request: NextRequest) {
  // 1. Auth
  const secret = request.nextUrl.searchParams.get('secret');
  if (!secret || secret !== process.env.NCM_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 2. Resolve the order identifier from query params or JSON body
  let orderId = request.nextUrl.searchParams.get('order_id') ?? undefined;
  let orderCode = request.nextUrl.searchParams.get('order_code') ?? undefined;

  if (!orderId && !orderCode) {
    try {
      const body = await request.json();
      orderId = body.order_id ?? undefined;
      orderCode = body.order_code ?? undefined;
    } catch {
      // no/invalid body - fall through to the validation below
    }
  }

  if (!orderId && !orderCode) {
    return NextResponse.json(
      { error: 'Provide order_id (UUID) or order_code.' },
      { status: 400 }
    );
  }

  const supabase = createServiceRoleClient();

  // 3. Find the order
  const query = supabase
    .from('orders')
    .select(
      'id, order_code, status, amount, payment_method, buyer_email, thriftcoin_awarded, thriftcoin_awarded_at'
    );
  const { data: order, error: findError } = orderId
    ? await query.eq('id', orderId).single()
    : await query.eq('order_code', orderCode!).single();

  if (findError || !order) {
    return NextResponse.json(
      { error: 'Order not found', identifier: orderId || orderCode },
      { status: 404 }
    );
  }

  // 4. Mark it completed (no-op if already completed). Stamp completed_at —
  // basis for the 24h refund window (migration 032) — only on the first
  // transition into 'completed'.
  const nowIso = new Date().toISOString();
  const completedUpdate: Record<string, unknown> = {
    status: 'completed',
    updated_at: nowIso,
  };
  if (order.status !== 'completed') {
    completedUpdate.completed_at = nowIso;
  }
  const { error: updateError } = await supabase
    .from('orders')
    .update(completedUpdate)
    .eq('id', order.id);

  if (updateError) {
    return NextResponse.json(
      { error: 'Failed to update order', detail: updateError.message },
      { status: 500 }
    );
  }

  // 5. Award ThriftCoin (idempotent server-side)
  const { data: coins, error: coinError } = await supabase.rpc(
    'award_thriftcoin_for_order',
    { p_order_id: order.id }
  );

  // 6. Re-read the audit fields so the response shows the end state
  const { data: after } = await supabase
    .from('orders')
    .select('status, thriftcoin_awarded, thriftcoin_awarded_at')
    .eq('id', order.id)
    .single();

  return NextResponse.json({
    success: true,
    order: {
      id: order.id,
      order_code: order.order_code,
      buyer_email: order.buyer_email,
      payment_method: order.payment_method,
      amount: order.amount,
    },
    previousStatus: order.status,
    newStatus: after?.status ?? 'completed',
    thriftcoin: {
      coinsAwardedThisCall: coinError ? 0 : (coins ?? 0),
      totalAwardedOnOrder: after?.thriftcoin_awarded ?? 0,
      awardedAt: after?.thriftcoin_awarded_at ?? null,
      alreadyAwardedBefore: order.thriftcoin_awarded_at != null,
      error: coinError?.message ?? null,
    },
  });
}

export async function POST(request: NextRequest) {
  return completeOrder(request);
}

// GET convenience so you can trigger it straight from a browser/curl with
// ?secret=...&order_code=...
export async function GET(request: NextRequest) {
  return completeOrder(request);
}
