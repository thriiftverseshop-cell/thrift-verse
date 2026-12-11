'use client';

import type { HomeReel } from '@/actions/reels';
import { usePlatformOffers } from '@/hooks/usePlatformOffers';
import { formatProductPrice, getDisplayPrice } from '@/utils/formatPrice';
import FadeImage from '@/_components/common/FadeImage';
import Link from 'next/link';

/** Expected height in card widths, for the pin-board's column balancing. */
export const REEL_CARD_HEIGHT = 15 / 9;


/** "Watch & shop" tile: the reel's poster with its first tagged listing. */
export default function ReelCard({ reel }: { reel: HomeReel }) {
  const product = reel.products[0];
  // Same price as ProductCard: a live Thriftverse offer, else the seller's
  // deal. Reels only carry pieces still for sale.
  const liveOffers = usePlatformOffers();
  const shown = getDisplayPrice(product, liveOffers);

  return (
    <Link prefetch={false}
      href={`/watch/${reel.id}`}
      aria-label={`Play video: ${product.title}`}
      className="group bg-primary text-surface relative block aspect-[9/15] w-full overflow-hidden rounded-2xl text-left"
    >
      <FadeImage
        src={reel.thumbnail_url}
        // The link's aria-label names it for screen readers; the alt is for Google Images.
        alt={`${product.title} video`}
        pulseClassName="bg-surface/10"
        className="object-cover group-hover:opacity-90"
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
      />
      <span className="bg-primary/55 absolute top-2 left-2 rounded-full px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-sm sm:top-3 sm:left-3 sm:text-xs">
        Watch &amp; shop
      </span>
      <span
        aria-hidden
        className="bg-surface absolute top-[44%] left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full sm:h-14 sm:w-14"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" className="fill-primary">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
      <span className="bg-surface text-primary absolute inset-x-2 bottom-2 block rounded-xl px-3 py-2.5 sm:inset-x-3 sm:bottom-3">
        <b className="block truncate text-xs sm:text-[13px]">{product.title}</b>
        <span className="text-xs font-bold sm:text-[13px]">
          <span className={shown.wasPrice ? 'text-deal' : ''}>{formatProductPrice(shown.price, 'NPR')}</span>
          {shown.wasPrice && (
            <s className="text-deal-was ml-1 font-medium">
              {formatProductPrice(shown.wasPrice, 'NPR').replace(/^NPR\s*/, '')}
            </s>
          )}
        </span>
      </span>
    </Link>
  );
}
