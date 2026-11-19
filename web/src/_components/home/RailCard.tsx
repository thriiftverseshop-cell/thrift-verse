import AddToCartButton from '@/_components/AddToCartButton';
import FadeImage from '@/_components/common/FadeImage';
import { pinTint } from '@/lib/card-layout';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { formatProductPrice, getOriginalPrice } from '@/utils/formatPrice';
import Link from 'next/link';

interface RailCardProps {
  product: CatalogueProduct;
  /** Where the seller is, for the meta line. */
  city: string | null;
}

/**
 * A product in a homepage rail: photo with its saving and a quick-add button,
 * then category and city, name, and the price against the original.
 */
export default function RailCard({ product, city }: RailCardProps) {
  const href = `/product/${product.id}`;
  const currency = product.store?.currency || 'NPR';
  const original = getOriginalPrice(product.details, product.price);
  const discount = original ? Math.round((1 - product.price / original) * 100) : 0;

  return (
    <article className="flex w-[148px] shrink-0 snap-start flex-col gap-2 sm:w-[210px] sm:gap-2.5">
      <div className="relative">
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className={`${pinTint(product.id)} relative block aspect-[4/5] overflow-hidden rounded-2xl sm:rounded-[20px]`}
        >
          {product.cover_image && (
            <FadeImage
              src={product.cover_image}
              alt=""
              className="object-cover hover:opacity-90"
              sizes="(max-width: 640px) 148px, 210px"
            />
          )}
          {discount >= 5 && (
            <span className="bg-surface text-deal absolute top-2 left-2 rounded-full px-2 py-[3px] text-[11px] font-extrabold sm:top-2.5 sm:left-2.5 sm:px-[9px] sm:py-1 sm:text-xs">
              −{discount}%
            </span>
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
        <Link href={href} className="truncate text-[13px] leading-[1.35] font-semibold sm:text-sm">
          {product.title}
        </Link>
        <span className="mt-0.5 text-[13px] sm:text-[15px]">
          <b className={discount >= 5 ? 'text-deal' : ''}>{formatProductPrice(product.price, currency)}</b>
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
