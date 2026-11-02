import { createOrderFromPayment } from '@/actions/payment';
import { checkIntentStatus } from '@/lib/esewa/intent';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

// ============================================================
// Mobile eSewa Intent - Status endpoint
// ============================================================
// The app polls this after handing off to the eSewa app (e.g. when it returns
// to the foreground). We ask eSewa for the booking status; when it reports
// COMPLETE we create the order server-side (idempotent) and return its id so the
// app can deep-link to the receipt.

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const bookingId = sp.get('bookingId');
  const correlationId = sp.get('correlationId');

  if (!bookingId || !correlationId) {
    return NextResponse.json(
      { error: 'Missing bookingId or correlationId' },
      { status: 400 }
    );
  }

  const result = await checkIntentStatus({ bookingId, correlationId });
  console.log('eSewa Intent status check', { bookingId, correlationId, result });
  if (!result.success) {
    return NextResponse.json(
      { error: result.error ?? 'Status check failed' },
      { status: 502 }
    );
  }

  // Only a SUCCESS payment settles. (eSewa Intent status values:
  // BOOKED | SUCCESS | PENDING | FAILED | CANCELED | REVERTED.)
  // The same transaction_uuid is either a ThriftCoin top-up (coin_purchases) or
  // a product order (payment_metadata) - settle whichever it is.
  if (result.status === 'SUCCESS' && result.transactionUuid) {
    const supabase = createServiceRoleClient();
    const { data: coinPurchase } = await supabase
      .from('coin_purchases')
      .select('transaction_uuid, coins')
      .eq('transaction_uuid', result.transactionUuid)
      .maybeSingle();

    // Coin top-up → credit the buyer's balance (idempotent in the RPC).
    if (coinPurchase) {
      const { data: newBalance, error: creditError } = await supabase.rpc(
        'credit_thriftcoin_purchase',
        {
          p_transaction_uuid: result.transactionUuid,
          p_reference_code: result.referenceCode ?? null,
        }
      );
      console.log('eSewa Intent credit_thriftcoin_purchase', {
        transactionUuid: result.transactionUuid,
        newBalance,
        creditError,
      });
      return NextResponse.json({
        status: result.status,
        kind: 'coin',
        coins: coinPurchase.coins,
        newBalance: newBalance ?? undefined,
      });
    }

    // Otherwise it's a product order.
    const order = await createOrderFromPayment(
      result.transactionUuid,
      result.referenceCode
    );
    console.log('eSewa Intent createOrderFromPayment', order);
    return NextResponse.json({
      status: result.status,
      kind: 'order',
      orderId: order.success ? order.orderId : undefined,
    });
  }

  // A top-up eSewa says is over can never be paid: mark it failed so it stops
  // reading as an open attempt (the campaign screen's "Not paid yet").
  if (
    (result.status === 'FAILED' ||
      result.status === 'CANCELED' ||
      result.status === 'REVERTED') &&
    result.transactionUuid
  ) {
    const supabase = createServiceRoleClient();
    await supabase
      .from('coin_purchases')
      .update({ status: 'failed' })
      .eq('transaction_uuid', result.transactionUuid)
      .eq('status', 'pending');
  }

  return NextResponse.json({ status: result.status ?? 'UNKNOWN' });
}
