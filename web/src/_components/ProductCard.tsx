'use client';

import AddToCartButton from '@/_components/AddToCartButton';
import FadeImage from '@/_components/common/FadeImage';
import { useFreeDeliveryCampaign } from '@/hooks/useFreeDeliveryCampaign';
import { pinRatio, pinTint } from '@/lib/card-layout';
import { freeDeliveryBadge } from '@/lib/free-delivery';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { Product, ProductWithStore } from '@/types/database';
import { formatProductPrice, getOriginalPrice } from '@/utils/formatPrice';
import Link from 'next/link';

interface ProductCardProps {
  product: Product | ProductWithStore | CatalogueProduct;
  currency?: string;
  /** Pin-board feeds vary the photo shape per product; even grids keep 3:4. */
  varyAspect?: boolean;
  /** Tagged in a seller's video. */
  hasVideo?: boolean;
  /** The seller's district, added to the meta line when known. */
  location?: string | null;
}

const ProductCard = ({
  product,
  currency = 'USD',
  varyAspect = false,
  hasVideo = false,
  location = null,
}: ProductCardProps) => {
  const store = 'store' in product ? product.store : null;
  const isSoldOut = product.availability_count === 0;
  const href = `/product/${product.id}`;

  // Free delivery. The lookup is shared across every card in the grid — see the
  // hook. Nothing to promise on a sold-out item, so it is skipped entirely.
  const { campaign: freeDeliveryCampaign } = useFreeDeliveryCampaign();
  const freeDelivery = isSoldOut
    ? null
    : freeDeliveryBadge(freeDeliveryCampaign, product.price);
  // Only the earned badge goes on the photo, where it has to stay short. The
  // threshold case is a line of copy under the title instead.
  const showFreePill = freeDelivery?.qualifies === true;
  const freeDeliveryThreshold =
    freeDelivery && !freeDelivery.qualifies ? freeDelivery.minOrderAmount : null;

  // Seller-declared original price (structured `details` field) - only present
  // when it is higher than what the item is listed at.
  const originalPrice = getOriginalPrice(product.details, product.price);

  const detail = (key: string) => {
    const value = product.details?.[key];
    return value != null && String(value).trim() ? String(value) : null;
  };
  const meta =
    [detail('brand'), detail('size'), product.condition, location]
      .filter(Boolean)
      .join(' · ') || store?.name;
  const discount = originalPrice
    ? Math.round((1 - product.price / originalPrice) * 100)
    : 0;
  const canAdd = !isSoldOut && Boolean(store?.id);

  return (
    <article className="group flex flex-col gap-1.5 sm:gap-2">
      <div className="relative">
        {/* Out of the tab order: the title below is the same link. */}
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className={`${pinTint(product.id)} relative block overflow-hidden rounded-2xl`}
          style={{ aspectRatio: varyAspect ? pinRatio(product.id) : 3 / 4 }}
        >
          {product.cover_image ? (
            <FadeImage
              src={product.cover_image}
              alt=""
              className="object-cover group-hover:opacity-90"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
            />
          ) : (
            <span className="text-muted absolute inset-x-0 top-[46%] text-center text-xs">
              No photo
            </span>
          )}

          {(hasVideo || showFreePill) && (
            <span className="absolute top-2 left-2 flex items-center gap-1.5 sm:top-3 sm:left-3">
              {hasVideo && (
                <span
                  aria-label="Has video"
                  className="bg-surface flex h-7 w-7 items-center justify-center rounded-full sm:h-8 sm:w-8"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="fill-primary">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              )}
              {showFreePill && (
                <span className="bg-surface text-primary rounded-full px-2.5 py-1 text-[11px] font-bold sm:text-xs">
                  Free delivery
                </span>
              )}
            </span>
          )}

          {isSoldOut ? (
            <span className="bg-primary text-surface absolute top-2 right-2 rounded-full px-2.5 py-1 text-[11px] font-extrabold sm:top-3 sm:right-3 sm:text-xs">
              Sold
            </span>
          ) : (
            discount >= 5 && (
              <span className="bg-tint-sage text-deal absolute top-2 right-2 flex h-6 items-center rounded-full px-2 text-[11px] font-extrabold sm:top-3 sm:right-3 sm:text-xs">
                −{discount}%
              </span>
            )
          )}

          <span
            className={`bg-surface text-primary absolute bottom-2 left-2 truncate rounded-full px-[9px] py-[5px] text-xs font-bold whitespace-nowrap sm:bottom-3 sm:left-3 sm:px-3 sm:py-[7px] sm:text-[13px] ${
              canAdd ? 'max-w-[calc(100%-16px)] sm:max-w-[calc(100%-70px)]' : 'max-w-[calc(100%-16px)]'
            }`}
          >
            {formatProductPrice(product.price, currency)}
            {originalPrice && (
              <s className="text-deal-was ml-1 hidden text-xs font-medium sm:inline">
                {formatProductPrice(originalPrice, currency).replace(/^NPR\s*/, '')}
              </s>
            )}
          </span>
        </Link>

        {/* Outside the photo link (a button can't nest in an anchor), laid over
            its corner. Phones skip it: their cards are too narrow for both. */}
        {canAdd && store && (
          <AddToCartButton
            product={product}
            store={store}
            icon="bag"
            className="absolute right-3 bottom-3 hidden h-[34px] w-[34px] sm:flex"
          />
        )}
      </div>

      <div className="flex flex-col gap-0.5 px-0.5 sm:gap-[3px] sm:px-1">
        <Link
          href={href}
          className="text-primary line-clamp-2 text-[13px] leading-[1.3] font-semibold sm:text-sm"
        >
          {product.title}
        </Link>
        {meta && (
          <span className="text-muted truncate text-[11px] sm:text-xs">{meta}</span>
        )}
        {freeDeliveryThreshold !== null && (
          <span className="text-muted truncate text-[11px] sm:text-xs">
            Free delivery over {formatProductPrice(freeDeliveryThreshold, currency)}
          </span>
        )}
      </div>
    </article>
  );
};

export default ProductCard;
