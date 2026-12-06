import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import Link from 'next/link';
import { TickerPrice } from './HomePrices';
import { priceFields } from './price-fields';

interface LiveTickerProps {
  items: { product: CatalogueProduct; city: string | null }[];
  className?: string;
}

/** A slow marquee of the newest listings: the "something is always arriving" strip. */
export default function LiveTicker({ items, className = '' }: LiveTickerProps) {
  if (items.length < 4) return null;
  const row = (hidden: boolean) => (
    <ul
      aria-hidden={hidden || undefined}
      className="flex shrink-0 items-center gap-2.5 pr-2.5"
    >
      {items.map(({ product, city }) => (
        <li key={product.id}>
          <Link prefetch={false}
            href={`/product/${product.id}`}
            tabIndex={hidden ? -1 : undefined}
            className="bg-fill hover:bg-primary/10 flex items-center gap-2 rounded-full py-1 pr-4 pl-1 text-[13px] whitespace-nowrap transition-colors"
          >
            <span className="bg-tint-sand relative h-8 w-8 overflow-hidden rounded-full">
              {product.cover_image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.cover_image}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              )}
            </span>
            <span className="max-w-[160px] truncate font-semibold">
              {product.title}
            </span>
            <span className="text-muted">
              {/* Follows live Thriftverse offers (client side). */}
              <TickerPrice product={priceFields(product)} />
              {city ? ` · ${city}` : ''}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-label="Latest listings"
      className={`group relative flex items-center gap-3 overflow-hidden ${className}`}
    >
      <span className="bg-surface text-deal relative z-10 inline-flex shrink-0 items-center gap-1.5 text-xs font-extrabold tracking-[0.08em] uppercase">
        <span
          aria-hidden
          className="bg-deal animate-soft-pulse h-2 w-2 rounded-full"
        />
        Just in
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent)]">
        <div className="animate-marquee-slow flex w-max group-hover:[animation-play-state:paused]">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </section>
  );
}
