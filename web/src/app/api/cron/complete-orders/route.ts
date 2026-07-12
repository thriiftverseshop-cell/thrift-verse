import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { processOrderUpdate } from '@/app/api/webhook/route';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

// ============================================================
// TEST / DEMO cron — force in-flight orders to "completed"
// ============================================================
// This does NOT ask NCM anything. It takes every order currently in
// 'processing' that has an ncm_order_id and runs it through the SAME code path
// as a real "Delivered" webhook (processOrderUpdate), so each order gets the
// full treatment: status → 'completed', completed_at stamped (opens the 24h
// refund window, migration 032), ThriftCoin awarded, seller revenue moved
// pending → confirmed, and a delivery notification sent.
//
// ⚠️ Intended for the demo/staging environment so the refund flow can be
// exercised without waiting on a real courier delivery. Do NOT schedule this
// against production data — it will complete orders that were never delivered.
//
// Auth: pass ?secret=$NCM_WEBHOOK_SECRET, or an "Authorization: Bearer
// <CRON_SECRET>" header (as Vercel Cron sends).
//
// Manual trigger:
//   curl "https://<host>/api/cron/complete-orders?secret=$NCM_WEBHOOK_SECRET"
//   curl "https://<host>/api/cron/complete-orders?secret=$NCM_WEBHOOK_SECRET&limit=5"

// Cap per run so a bad trigger can't complete the whole table at once.
const MAX_LIMIT = 100;

function isAuthorized(request: NextRequest): boolean {
  const secret = request.nextUrl.searchParams.get('secret');
  if (secret && secret === process.env.NCM_WEBHOOK_SECRET) return true;

  const auth = request.headers.get('authorization');
  if (
    auth &&
    process.env.CRON_SECRET &&
    auth === `Bearer ${process.env.CRON_SECRET}`
  ) {
    return true;
  }
  return false;
}

async function handle(request: NextRequest) {
  const startTime = Date.now();

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limitParam = Number(request.nextUrl.searchParams.get('limit'));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0
      ? Math.min(limitParam, MAX_LIMIT)
      : 25;

  const supabase = createServiceRoleClient();
  const now = new Date().toISOString();

  // In-flight orders that have been handed to NCM. Only these can be "delivered"
  // and become refund-eligible (the buyer's refund button requires an NCM id).
  const { data: orders, error } = await supabase
    .from('orders')
    .select('id, order_code, ncm_order_id, status')
    .eq('status', 'processing')
    .not('ncm_order_id', 'is', null)
    .limit(limit);

  if (error) {
    console.error('complete-orders cron: fetch failed', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders', detail: error.message },
      { status: 500 }
    );
  }

  if (!orders || orders.length === 0) {
    return NextResponse.json({
      success: true,
      message: 'No processing orders with an NCM id to complete',
      processed: 0,
      processingTimeMs: Date.now() - startTime,
    });
  }

  const results: Array<{
    orderId: string;
    orderCode: string | null;
    ok: boolean;
    error?: string;
  }> = [];

  for (const order of orders) {
    // Simulate a "Delivered" NCM event — reuses every side effect.
    const res = await processOrderUpdate(
      supabase,
      String(order.ncm_order_id),
      'Delivered',
      now
    );
    results.push({
      orderId: order.id,
      orderCode: order.order_code,
      ok: !!res.success,
      error: res.success ? undefined : res.error,
    });
  }

  const completed = results.filter((r) => r.ok).length;
  console.log(
    `complete-orders cron: completed ${completed}/${orders.length} order(s)`
  );

  return NextResponse.json({
    success: true,
    processed: completed,
    total: orders.length,
    results,
    processingTimeMs: Date.now() - startTime,
  });
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
