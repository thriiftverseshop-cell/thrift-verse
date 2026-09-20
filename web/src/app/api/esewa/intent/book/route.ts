import { resolveCheckoutOfferForPayment } from '@/actions/admin-offer-codes';
import { resolveFreeDeliveryForCheckout } from '@/actions/free-delivery';
import { getProductById } from '@/actions/products';
import { bookIntentPayment } from '@/lib/esewa/intent';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

// ============================================================
// Mobile eSewa Intent - Book endpoint
// ============================================================
// The Expo app calls this with the natively-collected checkout data. We
// recompute the amount server-side (never trusting the client), store payment
// metadata (so the order can be created once paid), sign + call eSewa's Book
// API, and return the deeplink the app opens to launch the eSewa app.

const SHIPPING_FEES = { home: 170, branch: 120 } as const;
type ShippingOption = keyof typeof SHIPPING_FEES;

function makeTransactionUuid(): string {
  // eSewa requires alphanumeric + hyphens only.
  return `tv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;

  const productId = sp.get('productId');
  const quantity = parseInt(sp.get('quantity') ?? '1', 10);
  const shippingOption = sp.get('shippingOption') as ShippingOption | null;
  const buyerName = sp.get('buyerName') ?? '';
  const buyerEmail = sp.get('buyerEmail') ?? '';
  const phone = sp.get('phone') ?? '';
  const street = sp.get('street') ?? '';
  const city = sp.get('city') ?? '';
  const district = sp.get('district') ?? '';
  const buyerNotes = sp.get('buyerNotes') ?? null;
  const offerCode = sp.get('offerCode') ?? null;
  const appRedirectUrl = sp.get('redirectUrl');

  if (!productId || !shippingOption || !SHIPPING_FEES[shippingOption]) {
    return NextResponse.json(
      { error: 'Missing or invalid checkout parameters' },
      { status: 400 }
    );
  }

  // Recompute amount server-side from the product.
  const product = await getProductById({ id: productId });
  if (!product) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }

  const qty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
  const itemsSubtotal = product.price * qty;
  const deliveryCharge = SHIPPING_FEES[shippingOption];

  // Resolve an offer code if supplied — seller-first, then platform-wide admin.
  const offerResult = offerCode
    ? await resolveCheckoutOfferForPayment({
        sellerId: product.store_id,
        code: offerCode,
        itemsSubtotal,
      })
    : { success: true as const, offer: undefined };

  if (!offerResult.success) {
    return NextResponse.json(
      { error: offerResult.error ?? 'Invalid offer code' },
      { status: 400 }
    );
  }

  const discountedItemsTotal =
    offerResult.offer?.discountedItemsTotal ?? itemsSubtotal;

  // Free delivery needs no parameter from the app: the campaign is code-less
  // and platform-wide, so the app sends the full fee and the waiver is decided
  // (and snapshotted) here, at the moment the buyer is charged. Doing it
  // server-side also means an older app build gets the discount for free.
  const freeDelivery = await resolveFreeDeliveryForCheckout({
    itemsSubtotal,
    shippingOption,
    shippingFee: deliveryCharge,
  });
  const payableDeliveryCharge =
    freeDelivery?.payableShippingFee ?? deliveryCharge;
  const deliveryDiscount = freeDelivery?.deliveryDiscountAmount ?? 0;

  const totalAmount = discountedItemsTotal + payableDeliveryCharge;

  // Store metadata keyed by transaction_uuid so /intent/status can create the
  // order once eSewa reports COMPLETE.
  const transactionUuid = makeTransactionUuid();
  const supabase = createServiceRoleClient();
  const { error: metadataError } = await supabase
    .from('payment_metadata')
    .insert({
      transaction_uuid: transactionUuid,
      product_id: productId,
      seller_id: product.store_id,
      buyer_email: buyerEmail,
      buyer_name: buyerName,
      shipping_address: { street, city, district, country: 'Nepal', phone },
      amount: totalAmount,
      items_subtotal: itemsSubtotal,
      discounted_items_total: discountedItemsTotal,
      quantity: qty,
      shipping_option: shippingOption,
      buyer_notes: buyerNotes,
      offer_code_id: offerResult.offer?.offerCodeId ?? null,
      offer_code_text: offerResult.offer?.code ?? null,
      offer_discount_percent: offerResult.offer?.discountPercent ?? null,
      offer_discount_amount: offerResult.offer?.discountAmount ?? null,
      offer_source: offerResult.offer?.source ?? null,
      admin_offer_code_id: offerResult.offer?.adminOfferCodeId ?? null,
      free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
      delivery_discount_amount: deliveryDiscount || null,
    });

  if (metadataError) {
    console.error('Intent: failed to store payment metadata', metadataError);
    return NextResponse.json(
      { error: 'Failed to initialize payment' },
      { status: 500 }
    );
  }

  const origin = request.nextUrl.origin;
  // Prefer the app's own deeplink so eSewa returns the user INTO the app after
  // payment (not a web page). Accept only app-ish schemes; otherwise fall back
  // to the web bridge page.
  const redirectUrl =
    appRedirectUrl && /^(thriftverse|exp|exps):\/\//.test(appRedirectUrl)
      ? appRedirectUrl
      : `${origin}/payment/app-return?status=success`;
  const booking = await bookIntentPayment({
    amount: totalAmount,
    transactionUuid,
    callbackUrl: `${origin}/api/esewa/intent/callback`,
    redirectUrl,
    customerId: buyerEmail || phone || 'guest',
    remarks: product.title.slice(0, 80),
  });

  if (!booking.success || !booking.deeplink) {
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
  });
}
