import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  revalidateBlogs,
  revalidateCatalogue,
  revalidateProduct,
  revalidateStore,
  revalidateStorefront,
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
// Repeat for `profiles` (a store going verified/unverified changes /explore)
// and for `blogs` (app migration 078): a post saved in admin then shows on
// /blogs, its page, the home page and the sitemap within seconds instead of
// after the hour-long cache.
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
  record?: ({ id?: string } & Record<string, unknown>) | null;
  old_record?: ({ id?: string } & Record<string, unknown>) | null;
  // Manual/ad-hoc callers may address a product directly.
  productId?: string;
}

/**
 * Columns that no cached page renders. An UPDATE that touches only these is
 * dropped without revalidating anything.
 *
 * This is the main lever on ISR writes. Every revalidation here costs a store
 * page rewrite plus a purge of the shared catalogue tag (~150 landing pages and
 * the sitemap), and the noisiest writers to these tables change nothing a
 * visitor can see: the mobile app saves `expo_push_tokens` on app open, and the
 * embeddings cron writes `embedding` to up to 20 products per run.
 *
 * Deliberately a denylist, not an allowlist: a column missing from here still
 * revalidates, so adding a displayed column later can never leave pages stale.
 * Only add a column once you are sure no page under /, /discover, /product,
 * /store or the SEO landing pages reads it.
 */
const IGNORED_COLUMNS: Record<string, ReadonlySet<string>> = {
  products: new Set([
    'updated_at',
    'embedding',
    'embedding_model',
    'embedding_generated_at',
  ]),
  profiles: new Set([
    'updated_at',
    'expo_push_tokens',
    'signup_step',
    'auth_completed',
    'shopping_preferences',
    // Verification submission documents. The resulting `is_verified` /
    // `verification_status` changes are NOT ignored.
    'pan_number',
    'owner_id_type',
    'owner_id_image',
    'pan_doc_image',
    'social_media_link',
    'verification_submitted_at',
    'verification_rejection_reason',
  ]),
};

/**
 * True when an UPDATE changed only columns in IGNORED_COLUMNS. Fails open:
 * INSERT, DELETE, manual calls, unknown tables and payloads without
 * `old_record` all count as visible changes.
 */
function isInvisibleUpdate(payload: SupabaseWebhookPayload): boolean {
  const { type, table, record, old_record } = payload;
  if (type !== 'UPDATE' || !table || !record || !old_record) return false;

  const ignored = IGNORED_COLUMNS[table];
  if (!ignored) return false;

  const columns = new Set([...Object.keys(record), ...Object.keys(old_record)]);
  for (const column of columns) {
    if (ignored.has(column)) continue;
    // Values are plain JSON from the webhook, so stringify is a sound deep
    // comparison for jsonb and array columns.
    if (JSON.stringify(record[column]) !== JSON.stringify(old_record[column])) {
      return false;
    }
  }
  return true;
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

/**
 * The Supabase webhook sends only the changed row's id, so the storefront path
 * has to be resolved before it can be pushed. Both helpers fail soft: a missed
 * revalidation is a stale page for up to an hour, never a failed write.
 */
async function storeUsernameForProduct(
  productId: string
): Promise<string | undefined> {
  try {
    const supabase = createServiceRoleClient();
    const { data } = await supabase
      .from('products')
      .select('profiles!inner(store_username)')
      .eq('id', productId)
      .maybeSingle();
    const joined = data as { profiles?: { store_username?: string } } | null;
    return joined?.profiles?.store_username ?? undefined;
  } catch (error) {
    console.error('Could not resolve store for product', productId, error);
    return undefined;
  }
}

async function storeUsernameForProfile(
  profileId?: string
): Promise<string | undefined> {
  if (!profileId) return undefined;
  try {
    const supabase = createServiceRoleClient();
    const { data } = await supabase
      .from('profiles')
      .select('store_username')
      .eq('id', profileId)
      .maybeSingle();
    return data?.store_username ?? undefined;
  } catch (error) {
    console.error('Could not resolve store for profile', profileId, error);
    return undefined;
  }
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

  // The journal. Its pages don't touch the catalogue, so this returns before
  // the product/profile handling (and its catalogue purge) below.
  if (table === 'blogs') {
    const slugs = [payload.record?.slug, payload.old_record?.slug].map((s) =>
      typeof s === 'string' ? s : null
    );
    revalidateBlogs(slugs);
    return NextResponse.json({
      revalidated: ['/blogs', ...slugs.filter(Boolean).map((s) => `/blogs/${s}`), '/', '/sitemap.xml'],
      table,
    });
  }

  if (isInvisibleUpdate(payload)) {
    return NextResponse.json({ revalidated: [], table, skipped: true });
  }

  const productId =
    payload.productId || payload.record?.id || payload.old_record?.id;

  const revalidated: string[] = [];

  if (table === 'products' && productId) {
    revalidateProduct(productId);
    revalidated.push(`/product/${productId}`, '/', '/discover');

    // Push the seller's storefront too. It is cached now, so a stock change
    // that is not pushed here would show stale availability on the store grid
    // until its window lapsed. One lookup, only on an actual product change.
    const storeUsername = await storeUsernameForProduct(productId);
    if (storeUsername) {
      revalidateStorefront(storeUsername);
      revalidated.push(`/store/${storeUsername}`);
    }
  } else if (table === 'profiles') {
    const storeUsername = await storeUsernameForProfile(productId);
    revalidateStore(storeUsername);
    revalidated.push('/', '/discover');
    if (storeUsername) revalidated.push(`/store/${storeUsername}`);
  } else {
    revalidateCatalogue();
    revalidated.push('/', '/discover');
  }

  return NextResponse.json({ revalidated, table: table ?? null });
}
