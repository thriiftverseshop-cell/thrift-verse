import TrackMetaPurchase from '@/_components/analytics/TrackMetaPurchase';
import TrackOnView from '@/_components/analytics/TrackOnView';
import FlowHeader from '@/_components/checkout/FlowHeader';
import OrderAccessGate from '@/_components/checkout/OrderAccessGate';
import PaidCartCleanup from '@/_components/checkout/PaidCartCleanup';
import RemainingCartNotice from '@/_components/checkout/RemainingCartNotice';
import FadeImage from '@/_components/common/FadeImage';
import CopyButton from '@/_components/CopyButton';
import DownloadReceipt from '@/_components/DownloadReceipt';
import ExploreNavbar from '@/_components/explore/ExploreNavbar';
import Footer from '@/_components/landing/Footer';
import ReportProductButton from '@/_components/ReportProductButton';
import { getProfileById } from '@/actions';
import { getOrderWithItems } from '@/actions/orders';
import { getProductById } from '@/actions/products';
import { ClarityEvents } from '@/lib/analytics/clarity';
import { pinTint } from '@/lib/card-layout';
import { isOrderAccessKey } from '@/lib/order-access';
import {
  PAYMENT_METHOD,
  normalizePaymentMethod,
  paymentMethodLabel,
} from '@/lib/payment-method';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import { formatAmount } from '@/utils/formatPrice';
import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

// Order receipts contain a buyer's name, address and phone number. noindex is a
// privacy requirement here, not an SEO preference - robots.txt alone would not
// stop an already-indexed URL from being served.
export const metadata: Metadata = {
  title: 'Order Details',
  robots: { index: false, follow: false, nocache: true },
  // The address carries the order's access key; links out mustn't pass it on.
  referrer: 'no-referrer',
};

interface OrderDetailsPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    view?: 'buyer' | 'seller';
    /** Set when arriving straight from checkout or the payment gateway. */
    placed?: string;
    /** The order's access key (lib/order-access). */
    k?: string;
  }>;
}

const STATUS = {
  completed: { label: 'Completed', tint: 'bg-tint-sage' },
  pending: { label: 'Pending', tint: 'bg-tint-butter' },
  processing: { label: 'Processing', tint: 'bg-tint-sky' },
  cancelled: { label: 'Cancelled', tint: 'bg-tint-rose' },
  refunded: { label: 'Refunded', tint: 'bg-tint-lilac' },
};

export default async function OrderDetailsPage({
  params,
  searchParams,
}: OrderDetailsPageProps) {
  const { id } = await params;
  const { view, placed, k } = await searchParams;

  // Without its key the page reveals nothing, not even whether the order
  // exists: the mobile number it was placed with opens it instead.
  if (!isOrderAccessKey(id, k)) {
    return (
      <div className="bg-background text-primary flex min-h-screen flex-col">
        <ExploreNavbar seamless />
        <OrderAccessGate orderId={id} view={view} />
        <Footer />
      </div>
    );
  }

  // Fetch order details with items (for multi-product orders)
  const order = await getOrderWithItems(id);

  if (!order) {
    notFound();
  }

  // Determine if viewer is the buyer based on searchParams
  const isBuyer = view === 'buyer';
  const justPlaced = isBuyer && placed === '1';

  // Fetch full product and seller details
  const product = order.product_id
    ? await getProductById({ id: order.product_id })
    : null;
  const seller = order.seller_id
    ? await getProfileById({ id: order.seller_id })
    : null;

  const status = STATUS[order.status];
  const currency = seller?.currency || 'NPR';
  const money = (amount: number) => formatAmount(amount, currency);
  const shippingFee = order.shipping_fee || 0;
  // What a free-delivery campaign covered on the buyer's behalf. shipping_fee is
  // already the amount the buyer PAID, so this is extra context, never something
  // to subtract again.
  const deliveryDiscount = Number(order.delivery_discount_amount) || 0;
  const deliveryWasFree = deliveryDiscount > 0;
  const itemsSubtotal =
    order.items_subtotal ?? Math.max(order.amount - shippingFee, 0);
  const discountedItemsTotal = order.discounted_items_total ?? itemsSubtotal;
  const offerDiscountAmount =
    order.offer_discount_amount ??
    Math.max(0, itemsSubtotal - discountedItemsTotal);
  const hasOffer = Boolean(order.offer_code_text) && offerDiscountAmount > 0;
  // A Thriftverse offer (072) has no code text; it gets its own line.
  const platformOfferDiscount = Number(order.platform_offer_discount) || 0;
  // Canonical check — matches 'COD', legacy 'Cash on Delivery', 'cod', etc.
  const paymentMethod = normalizePaymentMethod(order.payment_method);
  const isCodOrder = paymentMethod === PAYMENT_METHOD.COD;
  // A COD order is counted at checkout, when it's created. An online one is
  // counted here: this page is where the gateway's confirmed payment lands.
  const onlinePaymentTag =
    paymentMethod === PAYMENT_METHOD.ESEWA
      ? 'esewa'
      : paymentMethod === PAYMENT_METHOD.FONEPAY
        ? 'fonepay'
        : undefined;
  const isBranchPickup = order.shipping_option === 'branch';
  const address = order.shipping_address;

  // Multi-product orders list their items; older ones hang off a single product.
  const items =
    order.order_items && order.order_items.length > 0
      ? order.order_items.map((item) => ({
          id: item.id,
          name: item.product_name,
          image: item.cover_image,
          quantity: item.quantity,
          total: item.price * item.quantity,
        }))
      : [
          {
            id: order.id,
            name: product?.title || 'Product',
            image: product?.cover_image,
            quantity: order.quantity,
            total: itemsSubtotal,
          },
        ];

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-NP', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  // NCM returns status_history newest-first, so sort into chronological order.
  // The render below marks the last entry as the current status.
  const timelineEvents = [
    { status: 'Order placed', added_time: order.created_at },
    ...(order.ncm_data?.status_history ?? []),
  ].sort((a, b) => {
    const aTime = new Date(a.added_time).getTime();
    const bTime = new Date(b.added_time).getTime();
    if (isNaN(aTime) && isNaN(bTime)) return 0;
    if (isNaN(aTime)) return 1;
    if (isNaN(bTime)) return -1;
    return aTime - bTime;
  });
  const stillOnItsWay =
    order.status === 'pending' || order.status === 'processing';

  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      {justPlaced ? (
        <FlowHeader action={{ href: '/track-order', label: 'Track order' }} />
      ) : (
        <ExploreNavbar seamless />
      )}

      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-5 px-4 pt-8 pb-[72px] sm:px-6 sm:pt-12">
        {justPlaced ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <span
              aria-hidden
              className="bg-tint-sage flex h-[72px] w-[72px] items-center justify-center rounded-full"
            >
              <Check className="text-deal h-8 w-8" strokeWidth={2.4} />
            </span>
            <h1 className="text-[30px] leading-tight font-extrabold tracking-[-0.03em] sm:text-[38px]">
              Order placed. Thank you, {order.buyer_name.split(' ')[0]}!
            </h1>
            <p className="text-muted max-w-[520px] text-base leading-[1.6]">
              We’ve sent your order code to <b className="text-primary">{order.buyer_email}</b>. Save
              it: with your mobile number, it’s how you track this parcel.
            </p>
          </div>
        ) : (
          <div className="text-center">
            <h1 className="mb-1.5 text-4xl font-extrabold tracking-[-0.03em]">Your order</h1>
            <p className="text-muted text-[15px]">Placed {formatDate(order.created_at)}</p>
          </div>
        )}

        {justPlaced && (
          <>
            <TrackMetaPurchase
              key={`purchase-${order.id}`}
              orderId={order.id}
              value={order.amount}
              currency={currency}
              productIds={
                order.order_items && order.order_items.length > 0
                  ? order.order_items.map((item) => item.product_id)
                  : order.product_id
                    ? [order.product_id]
                    : []
              }
              quantity={items.reduce((sum, item) => sum + item.quantity, 0)}
            />
            <PaidCartCleanup />
            <RemainingCartNotice />
          </>
        )}

        {justPlaced && onlinePaymentTag && (
          <>
            <TrackOnView
              key={`paid-${order.id}`}
              event={ClarityEvents.PAYMENT_SUCCESS}
              tags={{ payment_method: onlinePaymentTag }}
              onceKey={`payment_success:${order.id}`}
            />
            <TrackOnView
              key={`placed-${order.id}`}
              event={ClarityEvents.ORDER_PLACED}
              tags={{ payment_method: onlinePaymentTag }}
              onceKey={`order_placed:${order.id}`}
            />
          </>
        )}
        {!justPlaced && <TrackOnView key={order.id} event={ClarityEvents.ORDER_VIEWED} />}

        <section aria-label="Your parcel" className="border-border flex flex-col gap-3.5 rounded-[28px] border p-5">
          <div className="flex items-center justify-between gap-2.5">
            <span className="min-w-0">
              {seller && (
                <span className="text-muted block truncate text-xs">
                  {seller.name}
                  {seller.store_username && (
                    <>
                      {' · '}
                      <a href={getStorefrontUrl(seller.store_username)} className="underline">
                        Visit store
                      </a>
                    </>
                  )}
                </span>
              )}
              <b className="text-[17px] tracking-[0.02em] break-all">
                {order.order_code ?? order.id}
              </b>
            </span>
            {order.order_code && (
              <CopyButton
                text={order.order_code}
                label="Copy order code"
                className="bg-fill text-primary h-10 w-10 shrink-0 justify-center rounded-full"
              />
            )}
          </div>

          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3">
              <span className={`${pinTint(item.id)} relative block h-[60px] w-12 shrink-0 overflow-hidden rounded-xl`}>
                {item.image && (
                  <FadeImage src={item.image} alt="" className="object-cover" sizes="48px" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <b className="line-clamp-2 text-sm">{item.name}</b>
                {item.quantity > 1 && (
                  <span className="text-muted text-[13px]">Qty {item.quantity}</span>
                )}
              </span>
              <b className="shrink-0 text-sm">{money(item.total)}</b>
            </div>
          ))}

          <dl className="border-border flex flex-col gap-2 border-t pt-3.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Items</dt>
              <dd className="font-semibold">{money(itemsSubtotal)}</dd>
            </div>
            {hasOffer && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Offer {order.offer_code_text}</dt>
                <dd className="text-deal font-semibold">−{money(offerDiscountAmount)}</dd>
              </div>
            )}
            {!hasOffer && platformOfferDiscount > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Thriftverse offer</dt>
                <dd className="text-deal font-semibold">−{money(platformOfferDiscount)}</dd>
              </div>
            )}
            {(shippingFee > 0 || deliveryWasFree) && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{isBranchPickup ? 'Branch pickup' : 'Home delivery'}</dt>
                <dd className="font-semibold">
                  {deliveryWasFree ? (
                    <>
                      <s className="text-muted mr-1.5 font-medium">{money(deliveryDiscount)}</s>
                      <span className="text-deal">Free</span>
                    </>
                  ) : (
                    money(shippingFee)
                  )}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-3 text-base">
              <dt className="font-extrabold">{isCodOrder ? 'To pay on delivery' : 'Paid'}</dt>
              <dd className="font-extrabold">{money(order.amount)}</dd>
            </div>
          </dl>
        </section>

        {justPlaced && (
          <section aria-label="What happens next" className="bg-panel rounded-[28px] p-6">
            <h2 className="mb-4 text-[19px] font-extrabold">What happens next</h2>
            <ol className="flex flex-col gap-4">
              {[
                {
                  title: 'The seller packs your piece',
                  text: 'Then hands it over to NCM for delivery.',
                },
                {
                  title: 'NCM brings it across Nepal',
                  text: 'Usually 1–2 days in Kathmandu Valley and 2–4 days to most other cities.',
                },
                {
                  title: isBranchPickup
                    ? 'Ready at your NCM branch'
                    : `Delivered to ${address.city}, ${address.district}`,
                  text: isCodOrder
                    ? `Keep ${money(order.amount)} ready to pay when it arrives.`
                    : `Paid with ${paymentMethodLabel(order.payment_method)}: ${money(order.amount)}. Nothing to pay at the door.`,
                },
              ].map((step, i) => (
                <li key={step.title} className="flex gap-3.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                      i === 0 ? 'bg-primary text-surface' : 'bg-line'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span>
                    <b>{step.title}</b>
                    <br />
                    <span className="text-muted text-sm">{step.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section aria-label="Order status" className="border-border flex flex-col gap-5 rounded-[28px] border p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[19px] font-extrabold">Status</h2>
            <span className={`${status.tint} inline-flex h-[34px] items-center rounded-full px-3.5 text-[13px] font-bold`}>
              {status.label}
            </span>
          </div>

          <ol className="flex flex-col">
            {timelineEvents.map((event, index) => {
              const isCurrent = index === timelineEvents.length - 1;
              return (
                <li key={index} className="flex gap-3.5">
                  <span className="flex flex-col items-center">
                    <span
                      className={`bg-primary h-[22px] w-[22px] shrink-0 rounded-full ${
                        isCurrent ? 'ring-tint-sky ring-[6px]' : ''
                      }`}
                    />
                    {(!isCurrent || stillOnItsWay) && (
                      <span className={`min-h-[34px] w-0.5 flex-1 ${isCurrent ? 'bg-line' : 'bg-primary'}`} />
                    )}
                  </span>
                  <span className="pb-3">
                    <b>{event.status}</b>
                    <br />
                    <span className="text-muted text-[13px]">
                      {formatDate(event.added_time)}
                      {isCurrent && order.ncm_order_id ? ` · NCM tracking ${order.ncm_order_id}` : ''}
                    </span>
                  </span>
                </li>
              );
            })}
            {stillOnItsWay && (
              <li className="flex gap-3.5">
                <span className="border-line h-[22px] w-[22px] shrink-0 rounded-full border-2" />
                <span>
                  <b className="text-muted">{isBranchPickup ? 'Ready for pickup' : 'Delivered'}</b>
                  <br />
                  <span className="text-muted text-[13px]">
                    {isBranchPickup ? 'At your NCM branch' : `${address.city}, ${address.district}`}
                  </span>
                </span>
              </li>
            )}
          </ol>

          <div className="border-border flex flex-wrap gap-2.5 border-t pt-[18px]">
            <Link
              href="/contact"
              className="bg-fill inline-flex h-[46px] items-center rounded-full px-[18px] text-sm font-semibold"
            >
              Contact support
            </Link>
            <Link
              href="/return-refund-policy"
              className="border-line text-muted inline-flex h-[46px] items-center rounded-full border px-[18px] text-sm font-semibold"
            >
              Return policy
            </Link>
          </div>
        </section>

        <section aria-label="Delivery and payment" className="border-border grid gap-5 rounded-[28px] border p-6 sm:grid-cols-2">
          <div>
            <h2 className="mb-2.5 text-base font-extrabold">Delivery to</h2>
            <p className="text-sm leading-relaxed">
              <b>{order.buyer_name}</b>
              <br />
              {address.street}, {address.city}, {address.district}, {address.country}
              <br />
              {address.phone}
              <br />
              <span className="break-all">{order.buyer_email}</span>
            </p>
          </div>
          <div>
            <h2 className="mb-2.5 text-base font-extrabold">Payment</h2>
            <p className="text-sm leading-relaxed">
              {paymentMethodLabel(order.payment_method)}
              <br />
              {formatDate(order.created_at)}
            </p>
            {/* Only show transaction code for non-COD payments */}
            {!isCodOrder && (
              <div className="mt-2 flex items-center gap-2 text-sm">
                <span className="break-all">{order.transaction_code}</span>
                <CopyButton text={order.transaction_code} label="Copy transaction code" />
              </div>
            )}
            {/* Download Receipt Button - Only for buyers and non-COD */}
            {isBuyer && !isCodOrder && (
              <div className="mt-3">
                <DownloadReceipt
                  transactionCode={order.transaction_code}
                  amount={order.amount.toString()}
                  transactionUuid={order.transaction_uuid}
                  currency={currency}
                  quantity={order.quantity}
                  paymentDate={formatDate(order.created_at)}
                  paymentMethod={order.payment_method}
                />
              </div>
            )}
          </div>
        </section>

        <div className="bg-tint-sage rounded-3xl px-5 py-4 text-sm leading-[1.55]">
          <b>Something not right when it arrives?</b> Report it within the return window and we’ll
          sort it out under the Thriftverse Guarantee.
        </div>

        {/* Report Button Section - Only for buyers */}
        {isBuyer && !justPlaced && (
          <ReportProductButton orderId={order.id} orderDate={order.created_at} />
        )}

        {justPlaced && (
          <div className="mt-2 flex flex-wrap justify-center gap-2.5">
            <Link
              href="/track-order"
              className="bg-primary text-surface inline-flex h-[52px] items-center rounded-full px-[26px] font-bold"
            >
              Track my order
            </Link>
            <Link href="/shop" className="bg-fill inline-flex h-[52px] items-center rounded-full px-[26px] font-bold">
              Keep shopping
            </Link>
          </div>
        )}
      </main>

      {!justPlaced && <Footer />}
    </div>
  );
}
