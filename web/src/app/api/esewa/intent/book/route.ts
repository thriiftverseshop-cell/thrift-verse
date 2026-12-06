import {
  HOLD_TTL_SECONDS,
  paymentMetadataDiscountFields,
  releasePlatformOfferHold,
  resolveCheckoutDiscount,
} from '@/lib/checkout/checkout-discount';
import { resolveFreeDeliveryForCheckout } from '@/actions/free-delivery';
import { getProductById } from '@/actions/products';
import { bookIntentPayment } from '@/lib/esewa/intent';
import {
  createServiceRoleClient,
  createUserTokenClient,
} from '@/lib/supabase/server';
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

// ── Make an offer (mobile migration 068) ───────────────────────────────────
// With `priceOfferId` the buyer is checking out at a price they negotiated in
// the app. The price comes ONLY from get_price_offer_for_checkout(), run as
// the buyer (their own access token), never from the request; and any failure
// is a refusal, never a silent fallback to the list price. The website itself
// has no offer UI, so only the app sends this.

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Stable tokens raised by the RPC -> what the app shows, and the HTTP status.
const PRICE_OFFER_ERRORS: Record<string, { status: number; error: string }> = {
  NOT_AUTHENTICATED: {
    status: 401,
    error: 'Please sign in again to buy at your offer price.',
  },
  OFFER_NOT_FOUND: { status: 404, error: 'We couldn’t find this offer.' },
  NOT_YOUR_OFFER: {
    status: 403,
    error: 'This offer belongs to a different account.',
  },
  OFFER_WRONG_PRODUCT: {
    status: 400,
    error: 'This offer is for a different item.',
  },
  OFFER_NOT_ACCEPTED: {
    status: 409,
    error: 'This offer hasn’t been accepted, so it can’t be used to buy.',
  },
  OFFER_EXPIRED: {
    status: 409,
    error:
      'Your offer price has expired. You can still buy at the listed price or make a new offer.',
  },
  OFFER_QUANTITY: {
    status: 400,
    error: 'An offer price covers one item only.',
  },
  PRODUCT_UNAVAILABLE: {
    status: 409,
    error: 'Sorry, this item is no longer available.',
  },
  OFFER_CODE_NOT_ALLOWED: {
    status: 400,
    error: 'Discount codes can’t be combined with an offer price.',
  },
  OFFER_CHECK_FAILED: {
    status: 400,
    error: 'We couldn’t confirm your offer price. Please try again.',
  },
};

function priceOfferError(token: string) {
  const code = Object.hasOwn(PRICE_OFFER_ERRORS, token)
    ? token
    : 'OFFER_CHECK_FAILED';
  const { status, error } = PRICE_OFFER_ERRORS[code];
  return NextResponse.json({ error, code }, { status });
}

interface CheckoutPriceOffer {
  offer_id: string;
  unit_price: number;
  list_price: number;
  seller_id: string;
  accept_expires_at: string;
}

/**
 * Validates the offer as the signed-in buyer and returns its unit price, or the
 * error token to refuse with.
 */
async function resolvePriceOffer(params: {
  accessToken: string;
  offerId: string;
  productId: string;
  quantity: number;
  sellerId: string;
}): Promise<
  { ok: true; offer: CheckoutPriceOffer } | { ok: false; code: string }
> {
  try {
    const supabase = createUserTokenClient(params.accessToken);
    const { data, error } = await supabase.rpc('get_price_offer_for_checkout', {
      p_offer_id: params.offerId,
      p_product_id: params.productId,
      p_quantity: params.quantity,
    });

    if (error) {
      const message = error.message ?? '';
      // The RPC raises bare tokens; PostgREST passes them through as message.
      const token = Object.keys(PRICE_OFFER_ERRORS).find(
        (key) => message === key || message.includes(key)
      );
      if (token) return { ok: false, code: token };
      // A bad or expired access token never reaches the function.
      if (error.code === 'PGRST301' || /jwt/i.test(message)) {
        return { ok: false, code: 'NOT_AUTHENTICATED' };
      }
      console.error('Intent: price offer check failed', {
        offerId: params.offerId,
        code: error.code,
        message,
      });
      return { ok: false, code: 'OFFER_CHECK_FAILED' };
    }

    const offer = data as CheckoutPriceOffer | null;
    const unitPrice = Number(offer?.unit_price);
    if (
      !offer ||
      offer.offer_id !== params.offerId ||
      offer.seller_id !== params.sellerId ||
      !Number.isFinite(unitPrice) ||
      unitPrice <= 0
    ) {
      console.error('Intent: unexpected price offer response', {
        offerId: params.offerId,
        offer,
      });
      return { ok: false, code: 'OFFER_CHECK_FAILED' };
    }

    return { ok: true, offer: { ...offer, unit_price: unitPrice } };
  } catch (error) {
    console.error('Intent: price offer check threw', error);
    return { ok: false, code: 'OFFER_CHECK_FAILED' };
  }
}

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
  // A code the app already resolved as a Thriftverse code offer (072), sent
  // instead of offerCode. Optional: the automatic offer applies without it.
  const platformOfferCode = sp.get('platformOfferCode') || null;
  const priceOfferId = sp.get('priceOfferId') || null;
  const appRedirectUrl = sp.get('redirectUrl');

  if (!productId || !shippingOption || !SHIPPING_FEES[shippingOption]) {
    return NextResponse.json(
      { error: 'Missing or invalid checkout parameters' },
      { status: 400 }
    );
  }

  if (priceOfferId) {
    if (offerCode || platformOfferCode) {
      return priceOfferError('OFFER_CODE_NOT_ALLOWED');
    }
    if (!UUID_RE.test(priceOfferId)) return priceOfferError('OFFER_NOT_FOUND');
  }

  // Recompute amount server-side from the product.
  const product = await getProductById({ id: productId });
  if (!product) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }

  const qty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
  let itemsSubtotal = product.price * qty;

  if (priceOfferId) {
    const accessToken = request.headers
      .get('authorization')
      ?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!accessToken) return priceOfferError('NOT_AUTHENTICATED');

    const priceOffer = await resolvePriceOffer({
      accessToken,
      offerId: priceOfferId,
      productId,
      quantity: qty,
      sellerId: product.store_id,
    });
    if (!priceOffer.ok) return priceOfferError(priceOffer.code);

    // Quantity is always 1 here (the RPC refuses anything else).
    itemsSubtotal = Math.round(priceOffer.offer.unit_price * 100) / 100;
  }

  const deliveryCharge = SHIPPING_FEES[shippingOption];

  // One item discount (072): a typed code (seller → Thriftverse code → promo
  // code) vs the best automatic Thriftverse offer, the bigger wins, never both.
  // At an accepted offer price there is no Thriftverse offer and no code.
  // The transaction id doubles as the hold on a Thriftverse offer (074), so
  // the status step that creates the order turns that hold into its usage.
  const transactionUuid = makeTransactionUuid();
  const discountResult = await resolveCheckoutDiscount({
    sellerId: product.store_id,
    lines: [{ productId, quantity: qty }],
    itemsSubtotal,
    code: offerCode,
    platformCode: platformOfferCode,
    buyerEmail: buyerEmail || null,
    priceOfferId,
    hold: { key: transactionUuid, ttlSeconds: HOLD_TTL_SECONDS.gateway },
  });

  if (!discountResult.ok) {
    return NextResponse.json({ error: discountResult.error }, { status: 400 });
  }

  const discountedItemsTotal = discountResult.result.discountedItemsTotal;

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
      // Seller / promo code columns; platform_offer_* only when a Thriftverse
      // offer applies (they exist from migration 072).
      ...paymentMetadataDiscountFields(discountResult.result),
      free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
      delivery_discount_amount: deliveryDiscount || null,
      // Only sent for offer checkouts, so this insert keeps working unchanged
      // on a database without migration 068.
      ...(priceOfferId ? { price_offer_id: priceOfferId } : {}),
    });

  if (metadataError) {
    console.error('Intent: failed to store payment metadata', metadataError);
    await releasePlatformOfferHold(transactionUuid);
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
    await releasePlatformOfferHold(transactionUuid);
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
