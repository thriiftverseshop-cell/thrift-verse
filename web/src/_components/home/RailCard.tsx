'use client';

import AddToCartButton from '@/_components/AddToCartButton';
import DiscountBadge from '@/_components/common/DiscountBadge';
import FadeImage from '@/_components/common/FadeImage';
import { usePlatformOffers } from '@/hooks/usePlatformOffers';
import { pinTint } from '@/lib/card-layout';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { formatProductPrice, getDisplayPrice } from '@/utils/formatPrice';
import Link from 'next/link';

interface RailCardProps {
  product: CatalogueProduct;
  /** Where the seller is, for the meta line. */
  city: string | null;
}

/**
 * A product in a homepage rail: photo with its saving and a quick-add button,
 * then category and city, name, and the price against the original.
 *
 * A client component for the live Thriftverse offers, as on ProductCard: the
 * server renders the list price (or the seller's deal) and the sale price
 * appears once the offers load.
 */
export default function RailCard({ product, city }: RailCardProps) {
  const href = `/product/${product.id}`;
  const currency = product.store?.currency || 'NPR';
  const isSoldOut = product.availability_count === 0;
  // Same price and saving as ProductCard: a live offer wins over a deal.
  const liveOffers = usePlatformOffers();
  const shown = getDisplayPrice(product, isSoldOut ? null : liveOffers);
  const original = shown.wasPrice;
  const discount = shown.percentOff;
  // "Rs 200" for a fixed offer; percent offers and deals show the percent.
  const badgeText =
    shown.offerBadge && !shown.offerBadge.endsWith('% off')
      ? shown.offerBadge.replace(/ off$/, '')
      : undefined;
  const showBadge = shown.offerBadge ? discount > 0 : discount >= 5;

  return (
    <article className="group flex w-[148px] shrink-0 snap-start flex-col gap-2 sm:w-[210px] sm:gap-2.5">
      <div className="relative">
        <Link prefetch={false}
          href={href}
          tabIndex={-1}
          aria-hidden
          className={`${pinTint(product.id)} relative block aspect-[4/5] overflow-hidden rounded-2xl sm:rounded-[20px]`}
        >
          {product.cover_image && (
            <FadeImage
              src={product.cover_image}
              // aria-hidden link: read by Google Images, not by screen readers.
              alt={product.title}
              className="object-cover transition-transform duration-500 ease-out hover:scale-105"
              sizes="(max-width: 640px) 148px, 210px"
            />
          )}
          {showBadge && (
            <DiscountBadge percent={discount} text={badgeText} className="top-2 left-2 sm:top-2.5 sm:left-2.5" />
          )}
        </Link>
        {product.store?.id && (
          <AddToCartButton
            product={product}
            store={product.store}
            className="absolute right-2 bottom-2 h-9 w-9 sm:right-2.5 sm:bottom-2.5 sm:h-10 sm:w-10"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5 px-0.5 sm:px-1">
        <span className="text-muted truncate text-[11px] sm:text-xs">
          {[product.category, city].filter(Boolean).join(' · ')}
        </span>
        <Link prefetch={false} href={href} className="truncate text-[13px] leading-[1.35] font-semibold sm:text-sm">
          {product.title}
        </Link>
        <span className="mt-0.5 text-[13px] sm:text-[15px]">
          <b className={showBadge ? 'text-deal' : ''}>{formatProductPrice(shown.price, currency)}</b>
          {original && (
            <s className="text-deal-was ml-1 text-[11px] sm:text-xs">
              {formatProductPrice(original, currency).replace(/^NPR\s*/, '')}
            </s>
          )}
        </span>
      </div>
    </article>
  );
}
