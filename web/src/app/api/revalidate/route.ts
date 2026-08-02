import { NextRequest, NextResponse } from 'next/server';
import {
  revalidateCatalogue,
  revalidateProduct,
  revalidateStore,
} from '@/lib/revalidate';

export const dynamic = 'force-dynamic';

// ============================================================
// On-demand ISR revalidation
// ============================================================
// Catalogue pages hold their cache far longer than they used to (see the
// `revalidate` exports on /explore, /discover and /product/[id]) so that Next
// stops rewriting cache entries on a timer. This endpoint is what buys the
// freshness back: whenever catalogue data actually changes, the affected
// paths get pushed and the change is live within seconds.
//
// It is designed to be driven by a Supabase Database Webhook on the
// `products` and `profiles` tables, so edits made from the mobile app - which
// never touch this codebase - still invalidate the web cache. Sellers list and
// edit inventory in the app, so without this hook those edits would sit behind
// the TTL.
//
// Setup (Supabase dashboard -> Database -> Webhooks), one per table:
//   Table:  products            (events: INSERT, UPDATE, DELETE)
//   Type:   HTTP Request -> POST
//   URL:    https://www.thriftverse.shop/api/revalidate
//   Header: x-revalidate-secret: $REVALIDATE_SECRET
//
// Repeat for `profiles` (a store going verified/unverified changes /explore).
//
// Manual trigger:
//   curl -X POST https://www.thriftverse.shop/api/revalidate \
//     -H "x-revalidate-secret: $REVALIDATE_SECRET" \
//     -H "content-type: application/json" \
//     -d '{"table":"products","record":{"id":"<product-id>"}}'

/**
 * Supabase sends the changed row as `record` (and `old_record` on
 * UPDATE/DELETE). Only the id and table are needed to decide what to push.
 */
interface SupabaseWebhookPayload {
  type?: 'INSERT' | 'UPDATE' | 'DELETE';
  table?: string;
  record?: { id?: string } | null;
  old_record?: { id?: string } | null;
  // Manual/ad-hoc callers may address a product directly.
  productId?: string;
}

function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.REVALIDATE_SECRET;

  // Fail closed. An unauthenticated revalidation endpoint is a free way for
  // anyone to force cache misses and burn the very budget this is protecting.
  if (!expected) {
    console.error('REVALIDATE_SECRET is not set; refusing to revalidate');
    return false;
  }

  const header = request.headers.get('x-revalidate-secret');
  if (header && header === expected) return true;

  const auth = request.headers.get('authorization');
  if (auth && auth === `Bearer ${expected}`) return true;

  return request.nextUrl.searchParams.get('secret') === expected;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let payload: SupabaseWebhookPayload = {};
  try {
    payload = await request.json();
  } catch {
    // An empty body is a valid "just refresh the listings" request.
  }

  const table = payload.table;
  const productId =
    payload.productId || payload.record?.id || payload.old_record?.id;

  const revalidated: string[] = [];

  if (table === 'products' && productId) {
    revalidateProduct(productId);
    revalidated.push(`/product/${productId}`, '/explore', '/discover');
  } else if (table === 'profiles') {
    revalidateStore();
    revalidated.push('/explore', '/discover');
  } else {
    revalidateCatalogue();
    revalidated.push('/explore', '/discover');
  }

  return NextResponse.json({ revalidated, table: table ?? null });
}
