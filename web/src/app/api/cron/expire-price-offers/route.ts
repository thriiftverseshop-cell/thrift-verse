import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

// ============================================================
// Make an offer — expiry sweep (fallback)
// ============================================================
// Offers are already correct without any job: every read and RPC treats a
// lapsed deadline as expired (mobile migration 067). This sweep only WRITES
// those expiries down and sends the "offer expired" notifications. Migration
// 067 schedules it every 10 minutes with pg_cron when that extension exists;
// this route is the fallback for a database without pg_cron.
//
// Auth: "Authorization: Bearer <CRON_SECRET>" (what Vercel Cron sends), or
// ?secret=<CRON_SECRET>. Fails closed when CRON_SECRET is unset.
//
// Manual trigger:
//   curl -H "Authorization: Bearer $CRON_SECRET" \
//     https://www.thriftverse.shop/api/cron/expire-price-offers

function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    console.error('CRON_SECRET is not set; refusing to expire price offers');
    return false;
  }

  const auth = request.headers.get('authorization');
  if (auth && auth === `Bearer ${expected}`) return true;

  return request.nextUrl.searchParams.get('secret') === expected;
}

async function handle(request: NextRequest) {
  const startTime = Date.now();

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc('expire_price_offers');

  if (error) {
    console.error('expire-price-offers cron: rpc failed', error);
    return NextResponse.json(
      { error: 'Failed to expire price offers', detail: error.message },
      { status: 500 }
    );
  }

  const expired = Number(data ?? 0);
  if (expired > 0) {
    console.log(`expire-price-offers cron: expired ${expired} offer(s)`);
  }

  return NextResponse.json({
    success: true,
    expired,
    processingTimeMs: Date.now() - startTime,
  });
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
