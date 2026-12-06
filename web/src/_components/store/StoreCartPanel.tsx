'use client';

import FadeImage from '@/_components/common/FadeImage';
import { getShippingFee } from '@/_components/ShippingOptionSelector';
import { useCart } from '@/contexts/CartContext';
import { useFreeDeliveryCampaign } from '@/hooks/useFreeDeliveryCampaign';
import { usePlatformOffers } from '@/hooks/usePlatformOffers';
import { pinTint } from '@/lib/card-layout';
import { trackCheckoutStart } from '@/lib/cart/track-checkout';
import { bestAutoOffer, offerBadgeText } from '@/lib/platform-offers';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { formatAmount, getDisplayPrice, getOriginalPrice } from '@/utils/formatPrice';
import { Check, Minus, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import type { StoreSiteStore } from './StoreSite';

interface StoreCartPanelProps {
  store: StoreSiteStore;
  products: CatalogueProduct[];
  /** The piece just added, for the confirmation line. */
  justAdded: string | null;
  onClose: () => void;
}

/**
 * The store site's cart, over the page: a side panel on desktop and a bottom
 * sheet on phones, so a shopper can keep browsing the store. It only ever holds
 * this store, which is what makes it one order and one parcel.
 */
export default function StoreCartPanel({
  store,
  products,
  justAdded,
  onClose,
}: StoreCartPanelProps) {
  const { getStoreCart, removeItem, updateQuantity } = useCart();
  const { campaign } = useFreeDeliveryCampaign();
  const liveOffers = usePlatformOffers();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const cart = getStoreCart(store.id);
  const items = cart?.items ?? [];
  const byId = new Map(products.map((product) => [product.id, product]));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  // A live Thriftverse offer, the same way the cart page reads it
  // (actions/cart getCartDetails): none on a sold item.
  const offerFor = (productId: string) => {
    const product = byId.get(productId);
    return product && product.availability_count > 0 ? bestAutoOffer(product, liveOffers) : null;
  };
  // The offer wins over the seller's deal, as on the cart page.
  const saved = items.reduce((sum, item) => {
    const offer = offerFor(item.productId);
    if (offer) return sum + offer.discount * item.quantity;
    const product = byId.get(item.productId);
    const original = product && getOriginalPrice(product.details, item.price);
    return original ? sum + (original - item.price) * item.quantity : sum;
  }, 0);
  const hasOffer = items.some((item) => offerFor(item.productId));
  const money = (amount: number) => formatAmount(amount, store.currency);
  const more = products
    .filter(
      (product) =>
        product.availability_count > 0 &&
        !items.some((item) => item.productId === product.id)
    )
    .slice(0, 3);

  return (
    <div className="fixed inset-0 z-[60]">
      <button
        type="button"
        aria-label="Close cart"
        tabIndex={-1}
        onClick={onClose}
        className="bg-primary/45 absolute inset-0 h-full w-full cursor-default lg:bg-primary/40"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Cart"
        className="bg-surface text-primary absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-[28px] lg:inset-y-3 lg:right-3 lg:left-auto lg:max-h-none lg:w-[420px] lg:rounded-[28px]"
      >
        <span
          aria-hidden
          className="bg-line mt-2.5 h-[5px] w-10 shrink-0 self-center rounded-sm lg:hidden"
        />
        <div className="border-border flex shrink-0 items-center justify-between border-b px-[18px] pt-2.5 pb-3 lg:px-5 lg:pt-5 lg:pb-3.5">
          <div className="min-w-0">
            <b className="text-lg lg:text-xl">Your cart</b>
            <div className="text-muted truncate text-xs lg:text-[13px]">
              From {store.name} · {count} {count === 1 ? 'item' : 'items'}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close cart"
            onClick={onClose}
            className="bg-fill flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            <X className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden />
          </button>
        </div>

        {justAdded && items.some((item) => item.productName === justAdded) && (
          <div className="bg-tint-sage flex shrink-0 items-center gap-2 px-[18px] py-3 text-[13px] font-semibold lg:px-5">
            <Check className="text-deal h-4 w-4 shrink-0" strokeWidth={2.6} aria-hidden />
            <span className="truncate">{justAdded} added to your cart</span>
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-[18px] py-3.5 lg:gap-4 lg:px-5 lg:py-4">
          {items.length === 0 ? (
            <div className="text-muted px-2.5 py-10 text-center text-sm">
              <b className="text-primary block text-base">Your cart is empty</b>
              Tap “Add” on any piece to save it here.
            </div>
          ) : (
            <>
              {items.map((item) => {
                const product = byId.get(item.productId);
                const offer = offerFor(item.productId);
                const original = product && getOriginalPrice(product.details, item.price);
                const meta = [
                  product?.category,
                  item.availabilityCount === 1
                    ? 'only 1 available'
                    : `${item.availabilityCount} available`,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <div key={item.productId} className="flex items-start gap-3">
                    <span
                      className={`${pinTint(item.productId)} relative block h-[74px] w-[60px] shrink-0 overflow-hidden rounded-xl lg:h-[90px] lg:w-[72px] lg:rounded-[14px]`}
                    >
                      {item.coverImage && (
                        <FadeImage src={item.coverImage} alt="" className="object-cover" sizes="72px" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="line-clamp-2 text-sm leading-[1.35]">{item.productName}</b>
                      <div className="text-muted mt-0.5 text-xs">{meta}</div>
                      {offer ? (
                        <div className="mt-1.5 text-sm">
                          <b className="text-deal">
                            {money(Math.max(item.price - offer.discount, 1) * item.quantity)}
                          </b>{' '}
                          <s className="text-deal-was text-xs">
                            {(item.price * item.quantity).toLocaleString('en-US')}
                          </s>{' '}
                          <span className="text-deal-was text-xs font-bold">{offerBadgeText(offer.offer)}</span>
                        </div>
                      ) : (
                        <div className="mt-1.5 text-sm">
                          <b className="text-deal">{money(item.price * item.quantity)}</b>{' '}
                          {original && (
                            <s className="text-deal-was text-xs">
                              {(original * item.quantity).toLocaleString('en-US')}
                            </s>
                          )}
                        </div>
                      )}
                      {item.availabilityCount > 1 && (
                        <div className="bg-fill mt-2 inline-flex items-center gap-1 rounded-full p-1">
                          <button
                            type="button"
                            aria-label={`Fewer of ${item.productName}`}
                            disabled={item.quantity <= 1}
                            onClick={() => updateQuantity(store.id, item.productId, item.quantity - 1)}
                            className="bg-surface flex h-7 w-7 cursor-pointer items-center justify-center rounded-full disabled:cursor-default disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" strokeWidth={2.4} aria-hidden />
                          </button>
                          <span aria-live="polite" className="w-6 text-center text-[13px] font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`More of ${item.productName}`}
                            disabled={item.quantity >= item.availabilityCount}
                            onClick={() => updateQuantity(store.id, item.productId, item.quantity + 1)}
                            className="bg-surface flex h-7 w-7 cursor-pointer items-center justify-center rounded-full disabled:cursor-default disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" strokeWidth={2.4} aria-hidden />
                          </button>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(store.id, item.productId)}
                      className="text-muted shrink-0 cursor-pointer py-2 text-xs font-semibold underline lg:text-[13px]"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}

              <p className="bg-panel text-muted rounded-[14px] px-3 py-2.5 text-xs leading-normal">
                This cart is for {store.name} only. It ships as one parcel
                {store.location ? ` from ${store.location}` : ''} with NCM. Pieces aren’t held until
                you order.
              </p>
            </>
          )}

          {more.length > 0 && (
            <div className="hidden lg:block">
              <b className="text-[13px]">More from {store.name}</b>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {more.map((product) => (
                  <Link prefetch={false} key={product.id} href={`/product/${product.id}`} className="flex min-w-0 flex-col gap-1">
                    <span className={`${pinTint(product.id)} relative block aspect-square overflow-hidden rounded-xl`}>
                      {product.cover_image && (
                        <FadeImage src={product.cover_image} alt="" className="object-cover" sizes="120px" />
                      )}
                    </span>
                    <span className="truncate text-xs font-semibold">{product.title}</span>
                    <b className="text-deal text-xs">{money(getDisplayPrice(product, liveOffers).price)}</b>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {cart && items.length > 0 && (
          <div className="border-border flex shrink-0 flex-col gap-2.5 border-t px-[18px] pt-3 pb-[max(22px,env(safe-area-inset-bottom))] lg:px-5 lg:pt-4 lg:pb-5">
            <div className="flex justify-between gap-3 text-sm lg:hidden">
              <span className="text-muted">Subtotal · delivery at checkout</span>
              <b>{money(subtotal)}</b>
            </div>
            <dl className="hidden flex-col gap-2 text-sm lg:flex">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-bold">{money(subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Delivery</dt>
                <dd>
                  {campaign
                    ? 'Worked out at checkout'
                    : `${money(getShippingFee('branch'))}–${getShippingFee('home')} at checkout`}
                </dd>
              </div>
              {saved > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">You save</dt>
                  <dd className="text-deal font-bold">{money(saved)}</dd>
                </div>
              )}
            </dl>
            {hasOffer && (
              <p className="text-muted text-xs leading-normal">
                Thriftverse offer prices are confirmed at checkout. One offer per order.
              </p>
            )}
            <Link prefetch={false}
              href={`/checkout?storeId=${store.id}`}
              onClick={() => trackCheckoutStart(cart)}
              className="bg-primary text-surface flex h-[54px] items-center justify-center rounded-full text-base font-bold"
            >
              Check out · {money(subtotal)}
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="bg-fill hidden h-[46px] cursor-pointer rounded-full text-sm font-bold lg:block"
            >
              Keep shopping
            </button>
            <span className="text-muted text-center text-[11px] lg:text-xs">
              No account needed · eSewa or cash on delivery
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
