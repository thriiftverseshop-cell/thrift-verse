'use client';

import { usePlatformOffers } from '@/hooks/usePlatformOffers';
import { formatProductPrice, getDisplayPrice } from '@/utils/formatPrice';
import type { PriceFields } from './price-fields';

// Prices on the homepage's server-rendered blocks (HomeShowcase, LiveTicker).
// The parts that follow the live Thriftverse offers live here: the same price
// and saving as ProductCard, the list price (or the seller's deal) until the
// offers load. Each takes priceFields(product), not the whole product.

const npr = (n: number) => n.toLocaleString('en-IN');

function useShownPrice(product: PriceFields) {
  const liveOffers = usePlatformOffers();
  return getDisplayPrice(product, product.availability_count === 0 ? null : liveOffers);
}

/** The price on a photo: sale price, then the struck-through price when `struck`. */
export function PricePill({ product, struck = true }: { product: PriceFields; struck?: boolean }) {
  const shown = useShownPrice(product);
  const was = struck ? shown.wasPrice : null;
  return (
    <span className="bg-surface text-primary absolute bottom-2.5 left-2.5 z-10 flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-extrabold whitespace-nowrap">
      NPR {npr(shown.price)}
      {was && <s className="text-deal-was font-medium">{npr(was)}</s>}
    </span>
  );
}

/** The round "−20%" on the hero collage; nothing when there is no real saving. */
export function SavingBubble({ product }: { product: PriceFields }) {
  const shown = useShownPrice(product);
  const off = shown.percentOff;
  if (shown.offerBadge ? off <= 0 : off < 5) return null;
  return (
    <span className="bg-deal-was text-surface absolute -top-2.5 -right-2.5 z-10 flex h-[52px] w-[52px] rotate-12 items-center justify-center rounded-full text-[13px] font-extrabold">
      −{off}%
    </span>
  );
}

/** A budget card's pick: just the amount it costs. */
export function PickPrice({ product }: { product: PriceFields }) {
  const shown = useShownPrice(product);
  return <b className="text-deal text-xs">{npr(shown.price)}</b>;
}

/** The "Just in" ticker's price: the sale price, then the struck-through one. */
export function TickerPrice({ product }: { product: PriceFields }) {
  const shown = useShownPrice(product);
  const { currency } = product;
  return (
    <>
      <span className={shown.wasPrice ? 'text-deal font-semibold' : ''}>
        {formatProductPrice(shown.price, currency)}
      </span>
      {shown.wasPrice && (
        <s className="text-deal-was ml-1">
          {formatProductPrice(shown.wasPrice, currency).replace(/^NPR\s*/, '')}
        </s>
      )}
    </>
  );
}
