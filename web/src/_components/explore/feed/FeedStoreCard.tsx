'use client';

import type { CatalogueStore } from '@/lib/seo/catalogue-types';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import FadeImage from '@/_components/common/FadeImage';
import VerifiedBadge from '@/_components/common/VerifiedBadge';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

/** Expected height in card widths, for the pin-board's column balancing. */
export const FEED_STORE_CARD_HEIGHT = 1.35;

const TILE_TINTS = ['bg-tint-peach', 'bg-tint-lilac', 'bg-tint-butter'];

interface FeedStoreCardProps {
  store: CatalogueStore;
  covers: string[];
  itemCount: number;
}

/** A store dropped into the product feed: three of its listings and a way in. */
export default function FeedStoreCard({ store, covers, itemCount }: FeedStoreCardProps) {
  const href = getStorefrontUrl(store.store_username);
  const hasAvatar = store.profile_image?.startsWith('http');

  return (
    <div className="border-border text-primary flex flex-col gap-3 rounded-2xl border p-3 sm:p-4">
      <div className="grid min-h-[140px] grid-cols-2 gap-1.5">
        {TILE_TINTS.map((tint, i) => (
          <span
            key={tint}
            className={`${tint} relative block overflow-hidden rounded-xl ${
              i === 0 ? 'row-span-2' : 'aspect-square'
            }`}
          >
            {covers[i] && (
              <FadeImage
                src={covers[i]}
                alt=""
                className="object-cover"
                sizes="(max-width: 640px) 25vw, 120px"
              />
            )}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2.5">
        <span className="bg-tint-slate relative block h-10 w-10 shrink-0 overflow-hidden rounded-full">
          {hasAvatar && (
            <FadeImage src={store.profile_image!} alt="" className="object-cover" sizes="40px" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <b className="truncate text-sm">{store.name}</b>
            {store.is_verified && <VerifiedBadge className="h-4 w-4" />}
          </div>
          <div className="text-muted truncate text-xs">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </div>
        </div>
      </div>
      <Link prefetch={false}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="bg-fill hover:bg-primary/10 flex h-10 items-center justify-center gap-1 rounded-full text-sm font-semibold transition-colors"
      >
        Visit store
        <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
      </Link>
    </div>
  );
}
