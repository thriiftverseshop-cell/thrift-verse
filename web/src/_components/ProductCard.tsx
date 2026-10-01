'use client';

import { useFreeDeliveryCampaign } from '@/hooks/useFreeDeliveryCampaign';
import { freeDeliveryBadge } from '@/lib/free-delivery';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { Product, ProductWithStore } from '@/types/database';
import {
  formatProductPrice,
  getDiscountPercent,
  getOriginalPrice,
} from '@/utils/formatPrice';
import { BLUR_DATA_URL } from '@/utils/imagePlaceholder';
import { ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

interface ProductCardProps {
  product: Product | ProductWithStore | CatalogueProduct;
  currency?: string;
}

const ProductCard = ({ product, currency = 'USD' }: ProductCardProps) => {
  const store = 'store' in product ? product.store : null;
  const isSoldOut = product.availability_count === 0;

  // Free delivery. The lookup is shared across every card in the grid — see the
  // hook. Nothing to promise on a sold-out item, so it is skipped entirely.
  const { campaign: freeDeliveryCampaign } = useFreeDeliveryCampaign();
  const freeDelivery = isSoldOut
    ? null
    : freeDeliveryBadge(freeDeliveryCampaign, product.price);
  // Only the earned badge goes on the image, where it has to stay short. The
  // threshold case is a line of copy under the price instead — it needs more
  // words than a pill can hold, and it is the quieter message of the two.
  const showFreePill = freeDelivery?.qualifies === true;
  const freeDeliveryThreshold =
    freeDelivery && !freeDelivery.qualifies ? freeDelivery.minOrderAmount : null;

  // Seller-declared original price (structured `details` field) - only present
  // when it is higher than what the item is listed at.
  const originalPrice = getOriginalPrice(product.details, product.price);
  const discountPercent = originalPrice
    ? getDiscountPercent(originalPrice, product.price)
    : 0;

  return (
    <div className="group">
      <div className="relative overflow-hidden rounded-xl bg-white shadow-sm transition-shadow duration-300 hover:shadow-md sm:rounded-2xl">
        {/* Image */}
        <Link
          href={`/product/${product.id}`}
          className="relative block aspect-square overflow-hidden bg-neutral-100 sm:aspect-[5/4]"
        >
          {product.cover_image ? (
            <Image
              src={product.cover_image}
              alt={product.title}
              fill
              loading="lazy"
              placeholder="blur"
              blurDataURL={BLUR_DATA_URL}
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="text-xs text-neutral-400 sm:text-sm">
                No image
              </span>
            </div>
          )}

          {/* Sold Badge */}
          {isSoldOut && (
            <div className="absolute top-2 right-2">
              <span className="rounded-full bg-red-600 px-3 py-1 text-[10px] font-semibold text-white shadow-sm sm:px-4 sm:py-1.5 sm:text-xs">
                Sold Out
              </span>
            </div>
          )}

          {/* Bottom-left, clear of the Sold Out badge. On the image rather than
              in the info block, which is a tight price row that would reflow. */}
          {showFreePill && (
            <div className="absolute bottom-2 left-2">
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-sm sm:px-2.5 sm:py-1 sm:text-[10px]">
                FREE DELIVERY
              </span>
            </div>
          )}
        </Link>

        {/* Info */}
        <div className="space-y-2.5 p-2.5 sm:space-y-3 sm:p-4">
          <Link href={`/product/${product.id}`}>
            <h3 className="truncate text-sm leading-tight font-semibold text-neutral-900 transition-colors group-hover:text-[#D4A373] sm:text-base">
              {product.title}
            </h3>
          </Link>

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              {/* A deal price goes green, then the red struck original, then
                  the % off - the same order and colors as the app's cards. */}
              <p
                className={`text-sm font-bold sm:text-lg ${
                  originalPrice ? 'text-deal' : 'text-[#D4A373]'
                }`}
              >
                {formatProductPrice(product.price, currency)}
              </p>

              {originalPrice && (
                <span className="text-[11px] font-medium text-deal-was line-through sm:text-sm">
                  {formatProductPrice(originalPrice, currency)}
                </span>
              )}

              {originalPrice && discountPercent > 0 && (
                <span className="self-center rounded-full bg-deal px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white sm:text-[10px]">
                  -{discountPercent}%
                </span>
              )}

              {freeDeliveryThreshold !== null && (
                <span className="w-full truncate text-[10px] font-semibold text-emerald-600 sm:text-xs">
                  Free delivery over {formatProductPrice(freeDeliveryThreshold, currency)}
                </span>
              )}
            </div>

            {/* Quick View Button */}
            <Link href={`/product/${product.id}`} className="shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 transition-all duration-300 group-hover:-translate-y-1 group-hover:bg-neutral-900 sm:h-10 sm:w-10">
                <ArrowUpRight className="h-4 w-4 text-neutral-900 transition-colors group-hover:text-white sm:h-5 sm:w-5" />
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
