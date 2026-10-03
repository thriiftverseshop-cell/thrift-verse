import { bookIntentPayment } from '@/lib/esewa/intent';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

// ============================================================
// Mobile eSewa Intent - Buy ThriftCoin (top-up) Book endpoint
// ============================================================
// The Expo app calls this to top up the signed-in user's ThriftCoin balance.
// Unlike a product order, the credit goes to the AUTHENTICATED user, so this
// route requires a Bearer access token and resolves the real profile id from it
// (never trusting a client-supplied email/id). We compute coins + the grossed-up
// charge SERVER-SIDE, store a coin_purchases row, sign + book eSewa, and return
// the deeplink. Coins are credited later by /intent/status on SUCCESS.

// Top-up bounds on the coin VALUE (NPR), independent of the gateway fee.
const MIN_BASE_NPR = 20;
const MAX_BASE_NPR = 50_000;

function makeTransactionUuid(): string {
  // eSewa requires alphanumeric + hyphens only.
  return `tc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function POST(request: NextRequest) {
  // ── 1. Authenticate the caller from the Bearer token ──────────────────────
  const authHeader = request.headers.get('authorization') ?? '';
  const token = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!token) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
  }

  // ── 2. Validate the requested coin value ──────────────────────────────────
  const body = await request.json().catch(() => null);
  const baseNpr = Math.round(Number(body?.baseNpr));
  const appRedirectUrl: string | undefined = body?.redirectUrl;

  if (!Number.isFinite(baseNpr) || baseNpr < MIN_BASE_NPR || baseNpr > MAX_BASE_NPR) {
    return NextResponse.json(
      { error: `Amount must be between Rs${MIN_BASE_NPR} and Rs${MAX_BASE_NPR}.` },
      { status: 400 }
    );
  }

  // ── 3. Compute coins + grossed-up charge from the admin settings ──────────
  const { data: settings } = await supabase
    .from('thriftcoin_settings')
    .select('coins_per_npr, gateway_fee_percent')
    .eq('id', 1)
    .single();

  const coinsPerNpr = Number(settings?.coins_per_npr ?? 100);
  const feePercent = Number(settings?.gateway_fee_percent ?? 2);
  const feeRate = feePercent / 100;

  const coins = Math.round(baseNpr * coinsPerNpr);
  // Gross up so that after eSewa's MDR we still net the full coin value.
  // ceil avoids ever undercharging by a sub-rupee rounding.
  const totalNpr =
    feeRate > 0 && feeRate < 1 ? Math.ceil(baseNpr / (1 - feeRate)) : baseNpr;
  const gatewayFeeNpr = totalNpr - baseNpr;

  // ── 4. Store the pending top-up keyed by transaction_uuid ─────────────────
  const transactionUuid = makeTransactionUuid();
  const { error: insertError } = await supabase.from('coin_purchases').insert({
    transaction_uuid: transactionUuid,
    buyer_id: user.id,
    base_npr: baseNpr,
    gateway_fee_npr: gatewayFeeNpr,
    total_npr: totalNpr,
    coins,
  });
  if (insertError) {
    console.error('Coin top-up: failed to store coin_purchases', insertError);
    return NextResponse.json(
      { error: 'Failed to initialize top-up' },
      { status: 500 }
    );
  }

  // ── 5. Sign + book the eSewa Intent payment ───────────────────────────────
  const origin = request.nextUrl.origin;
  const redirectUrl =
    appRedirectUrl && /^(thriftverse|exp|exps):\/\//.test(appRedirectUrl)
      ? appRedirectUrl
      : `${origin}/payment/app-return?status=success`;

  const booking = await bookIntentPayment({
    amount: totalNpr,
    transactionUuid,
    callbackUrl: `${origin}/api/esewa/intent/callback`,
    redirectUrl,
    customerId: user.email || user.id,
    remarks: 'ThriftCoin top-up',
  });

  if (!booking.success || !booking.deeplink) {
    // Mark the attempt failed so it can't be settled later.
    await supabase
      .from('coin_purchases')
      .update({ status: 'failed' })
      .eq('transaction_uuid', transactionUuid);
    return NextResponse.json(
      { error: booking.error ?? 'Failed to book payment' },
      { status: 502 }
    );
  }

  return NextResponse.json({
    deeplink: booking.deeplink,
    bookingId: booking.bookingId,
    correlationId: booking.correlationId,
    transactionUuid,
    coins,
    baseNpr,
    gatewayFeeNpr,
    totalNpr,
  });
}
