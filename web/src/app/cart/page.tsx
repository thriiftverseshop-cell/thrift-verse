'use client';

import { getCartDetails, type CartDetails } from '@/actions/cart';
import TrackOnView from '@/_components/analytics/TrackOnView';
import FadeImage from '@/_components/common/FadeImage';
import VerifiedBadge from '@/_components/common/VerifiedBadge';
import ExploreNavbar from '@/_components/explore/ExploreNavbar';
import Footer from '@/_components/landing/Footer';
import LookingForCard from '@/_components/looking-for/LookingForCard';
import { getShippingFee } from '@/_components/ShippingOptionSelector';
import { useCart } from '@/contexts/CartContext';
import { useFreeDeliveryCampaign } from '@/hooks/useFreeDeliveryCampaign';
import { ClarityEvents } from '@/lib/analytics/clarity';
import { trackCheckoutStart } from '@/lib/cart/track-checkout';
import { pinTint } from '@/lib/card-layout';
import type { StoreCart } from '@/types/cart';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import { formatAmount } from '@/utils/formatPrice';
import { ChevronLeft, Minus, Plus, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const checkoutHref = (cart: StoreCart) => `/checkout?storeId=${cart.storeId}`;

/**
 * Everything in the cart, grouped by store. An order and its payment belong to
 * one store, so several stores check out one at a time.
 */
export default function CartPage() {
  const { carts, isInitialized, updateQuantity, removeItem } = useCart();
  const { campaign } = useFreeDeliveryCampaign();
  const [details, setDetails] = useState<CartDetails | null>(null);

  const stores = Object.values(carts).filter((cart) => cart.items.length > 0);
  const productIds = stores
    .flatMap((cart) => cart.items.map((item) => item.productId))
    .sort()
    .join(',');

  useEffect(() => {
    if (!productIds) return;
    getCartDetails(productIds.split(','))
      .then(setDetails)
      .catch(() => {
        /* the cart still works without the extra detail */
      });
  }, [productIds]);

  const pieces = stores.reduce(
    (sum, cart) => sum + cart.items.reduce((count, item) => count + item.quantity, 0),
    0
  );
  const currency = stores[0]?.currency ?? 'NPR';
  const itemsTotal = stores.reduce(
    (sum, cart) =>
      sum + cart.items.reduce((total, item) => total + item.price * item.quantity, 0),
    0
  );
  // A Thriftverse offer wins over the seller's original-price deal, as on the
  // cards. Offers are a hint here: checkout prices the whole order.
  const saved = stores.reduce(
    (sum, cart) =>
      sum +
      cart.items.reduce((total, item) => {
        const product = details?.products[item.productId];
        if (product?.offer) return total + product.offer.unitDiscount * item.quantity;
        const original = product?.originalPrice;
        return original ? total + (original - item.price) * item.quantity : total;
      }, 0),
    0
  );
  const money = (amount: number, inCurrency = currency) => formatAmount(amount, inCurrency);

  const soldOutIn = (cart: StoreCart) =>
    cart.items.some((item) => details?.products[item.productId]?.available === false);

  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      <ExploreNavbar seamless />

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-7 pb-[72px] sm:px-6">
        <Link href="/shop" className="text-muted inline-flex items-center gap-1 text-sm font-semibold">
          <ChevronLeft className="h-4 w-4" strokeWidth={2.4} aria-hidden />
          Keep shopping
        </Link>
        <h1 className="mt-3 mb-1 text-4xl font-extrabold tracking-[-0.03em]">Your cart</h1>

        {!isInitialized ? (
          <div aria-hidden className="mt-7 flex flex-col gap-4">
            {[0, 1].map((i) => (
              <div key={i} className="border-border flex gap-4 rounded-[28px] border p-5">
                <span className="bg-fill h-[120px] w-24 animate-pulse rounded-2xl" />
                <span className="flex flex-1 flex-col gap-2 pt-1">
                  <span className="bg-fill h-4 w-2/3 animate-pulse rounded-full" />
                  <span className="bg-fill h-3 w-1/3 animate-pulse rounded-full" />
                </span>
              </div>
            ))}
          </div>
        ) : stores.length === 0 ? (
          <div className="bg-panel mt-7 rounded-[28px] px-6 py-14 text-center">
            <TrackOnView event={ClarityEvents.EMPTY_STATE_SEEN} />
            <b className="text-lg">Nothing in your cart yet</b>
            <p className="text-muted mt-2 text-sm">Every piece is one of a kind, so don’t wait long.</p>
            <Link
              href="/shop"
              className="bg-primary text-surface mt-5 inline-flex h-12 items-center rounded-full px-6 font-semibold"
            >
              Start shopping
            </Link>
            <p className="mt-5">
              <LookingForCard variant="link" cta="Still looking for something? Tell sellers" />
            </p>
          </div>
        ) : (
          <>
            <p className="text-muted mb-7 text-[15px]">
              {pieces} {pieces === 1 ? 'piece' : 'pieces'} from {stores.length}{' '}
              {stores.length === 1 ? 'store' : 'stores'}
              {stores.length > 1 && ' · each store ships its own parcel'}
            </p>

            <div className="flex flex-col gap-7 lg:flex-row lg:items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-4">
                {stores.map((cart) => {
                  const store = details?.stores[cart.storeId];
                  const subtotal = cart.items.reduce(
                    (sum, item) => sum + item.price * item.quantity,
                    0
                  );
                  return (
                    <section
                      key={cart.storeId}
                      aria-label={`From ${cart.storeName}`}
                      className="border-border rounded-[28px] border p-5"
                    >
                      <div className="border-border flex flex-wrap items-center gap-3 border-b pb-4">
                        <span className="bg-tint-slate relative block h-10 w-10 shrink-0 overflow-hidden rounded-full">
                          {store?.avatar && (
                            <FadeImage src={store.avatar} alt="" className="object-cover" sizes="40px" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <b className="truncate">{cart.storeName}</b>
                            {store?.isVerified && <VerifiedBadge className="h-4 w-4" />}
                          </div>
                          {store?.district && (
                            <div className="text-muted text-[13px]">{store.district}</div>
                          )}
                        </div>
                        {store?.username && (
                          <a
                            href={getStorefrontUrl(store.username)}
                            className="basis-full text-[13px] font-semibold underline sm:basis-auto"
                          >
                            Add more from this store
                          </a>
                        )}
                      </div>

                      {cart.items.map((item) => {
                        const product = details?.products[item.productId];
                        const meta = [
                          product?.size,
                          product?.condition,
                          item.availabilityCount === 1 ? 'One of one' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ');
                        return (
                          <div key={item.productId} className="flex items-start gap-4 pt-4">
                            <Link
                              href={`/product/${item.productId}`}
                              className={`${pinTint(item.productId)} relative block h-[120px] w-24 shrink-0 overflow-hidden rounded-2xl`}
                            >
                              {item.coverImage && (
                                <FadeImage src={item.coverImage} alt="" className="object-cover" sizes="96px" />
                              )}
                            </Link>
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              {product?.brand && (
                                <span className="text-[13px] font-bold">{product.brand}</span>
                              )}
                              <Link href={`/product/${item.productId}`} className="text-base font-semibold">
                                {item.productName}
                              </Link>
                              {meta && <span className="text-muted text-[13px]">{meta}</span>}
                              {product?.available === false && (
                                <span className="text-deal-was text-[13px] font-semibold">
                                  Sold out. Remove it to check out.
                                </span>
                              )}
                              <div className="mt-2 flex flex-wrap items-center gap-4">
                                {item.availabilityCount > 1 && (
                                  <div className="bg-fill flex items-center gap-1 rounded-full p-1">
                                    <button
                                      type="button"
                                      aria-label={`Fewer of ${item.productName}`}
                                      disabled={item.quantity <= 1}
                                      onClick={() => updateQuantity(cart.storeId, item.productId, item.quantity - 1)}
                                      className="bg-surface flex h-8 w-8 cursor-pointer items-center justify-center rounded-full disabled:cursor-default disabled:opacity-40"
                                    >
                                      <Minus className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
                                    </button>
                                    <span aria-live="polite" className="w-7 text-center text-sm font-bold tabular-nums">
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`More of ${item.productName}`}
                                      disabled={item.quantity >= item.availabilityCount}
                                      onClick={() => updateQuantity(cart.storeId, item.productId, item.quantity + 1)}
                                      className="bg-surface flex h-8 w-8 cursor-pointer items-center justify-center rounded-full disabled:cursor-default disabled:opacity-40"
                                    >
                                      <Plus className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
                                    </button>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeItem(cart.storeId, item.productId)}
                                  className="text-muted cursor-pointer py-1.5 text-[13px] font-semibold underline"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              {product?.offer ? (
                                <>
                                  <b className="text-deal text-[17px]">
                                    {money(
                                      Math.max(item.price - product.offer.unitDiscount, 1) * item.quantity,
                                      cart.currency
                                    )}
                                  </b>
                                  <br />
                                  <s className="text-deal-was text-[13px]">
                                    {(item.price * item.quantity).toLocaleString('en-US')}
                                  </s>
                                  <br />
                                  <span className="text-deal-was text-xs font-bold">
                                    {product.offer.badge}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <b className="text-deal text-[17px]">
                                    {money(item.price * item.quantity, cart.currency)}
                                  </b>
                                  {product?.originalPrice && (
                                    <>
                                      <br />
                                      <s className="text-deal-was text-[13px]">
                                        {(product.originalPrice * item.quantity).toLocaleString('en-US')}
                                      </s>
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {stores.length > 1 && (
                        <div className="border-border mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                          <span className="text-sm">
                            Subtotal <b>{money(subtotal, cart.currency)}</b>
                          </span>
                          {soldOutIn(cart) ? (
                            <span className="bg-fill text-muted flex h-11 items-center rounded-full px-5 text-sm font-bold">
                              Check out this store
                            </span>
                          ) : (
                            <Link
                              href={checkoutHref(cart)}
                              onClick={() => trackCheckoutStart(cart)}
                              className="bg-primary text-surface flex h-11 items-center rounded-full px-5 text-sm font-bold"
                            >
                              Check out this store
                            </Link>
                          )}
                        </div>
                      )}
                    </section>
                  );
                })}

                <p className="text-muted mx-2 mt-1 text-[13px] leading-[1.6]">
                  Items in your cart aren’t held, so someone else can still buy them until you order.
                </p>
              </div>

              <aside
                aria-label="Order summary"
                className="flex w-full shrink-0 flex-col gap-3.5 lg:sticky lg:top-24 lg:w-[380px]"
              >
                <div className="bg-panel flex flex-col gap-3.5 rounded-[28px] p-6">
                  <h2 className="text-xl font-extrabold">Summary</h2>
                  <dl className="flex flex-col gap-2.5 text-[15px]">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Items ({pieces})</dt>
                      <dd className="font-semibold">{money(itemsTotal)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Delivery</dt>
                      <dd className="text-right font-semibold">
                        {campaign
                          ? 'Worked out at checkout'
                          : `from ${money(getShippingFee('branch'))} / parcel`}
                      </dd>
                    </div>
                    {saved > 0 && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">You save</dt>
                        <dd className="text-deal font-bold">{money(saved)}</dd>
                      </div>
                    )}
                  </dl>
                  {stores.some((cart) =>
                    cart.items.some((item) => details?.products[item.productId]?.offer)
                  ) && (
                    <p className="text-muted text-[13px] leading-normal">
                      Thriftverse offer prices are confirmed at checkout. One offer per order.
                    </p>
                  )}
                  {stores.length === 1 ? (
                    soldOutIn(stores[0]) ? (
                      <span className="bg-fill text-muted flex h-[54px] items-center justify-center rounded-full text-base font-bold">
                        Check out as guest
                      </span>
                    ) : (
                      <Link
                        href={checkoutHref(stores[0])}
                        onClick={() => trackCheckoutStart(stores[0])}
                        className="bg-primary text-surface flex h-[54px] items-center justify-center rounded-full text-base font-bold"
                      >
                        Check out as guest
                      </Link>
                    )
                  ) : (
                    <p className="bg-surface rounded-2xl px-4 py-3 text-sm leading-normal">
                      Your {stores.length} stores are paid separately. Check out each one above.
                    </p>
                  )}
                  <span className="text-muted text-center text-[13px]">
                    No account needed · eSewa or cash on delivery
                  </span>
                </div>
                <div className="bg-tint-sage flex gap-3 rounded-3xl px-5 py-[18px] text-sm leading-normal">
                  <ShieldCheck className="h-[22px] w-[22px] shrink-0" strokeWidth={1.9} aria-hidden />
                  <span>
                    <b>Thriftverse Guarantee.</b> If a piece isn’t as described, report it within the
                    return window for a full refund.
                  </span>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
