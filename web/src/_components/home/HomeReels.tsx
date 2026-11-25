'use client';

import type { HomeReel } from '@/actions/reels';
import { fetchHomeReels } from '@/lib/home-reels';
import ReelCard from '@/_components/explore/feed/ReelCard';
import { loadCached, peekCached } from '@/lib/session-cache';
import Link from 'next/link';
import { useEffect, useState } from 'react';

// Shared with the feed, so going from home to /shop does not refetch them.
const REELS_CACHE_KEY = 'home-reels';

/**
 * "Watch & shop" on the homepage. Fetched in the browser rather than with the
 * day-cached page, so new videos show up without a rebuild. The section stays
 * out of the page until there is something to show.
 */
export default function HomeReels({ className = '' }: { className?: string }) {
  const [reels, setReels] = useState<HomeReel[]>(
    () => peekCached<HomeReel[]>(REELS_CACHE_KEY) ?? []
  );

  useEffect(() => {
    loadCached(REELS_CACHE_KEY, fetchHomeReels)
      .then(setReels)
      .catch(() => {
        /* no section */
      });
  }, []);

  const shown = reels.filter((reel) => reel.products.length > 0).slice(0, 6);
  if (shown.length === 0) return null;

  return (
    <section aria-labelledby="watch-h" className={className}>
      <div className="mb-4 flex items-end justify-between gap-3 sm:mb-[18px]">
        <div>
          <h2 id="watch-h" className="text-xl font-extrabold tracking-[-0.03em] sm:text-[28px]">
            Watch &amp; shop
          </h2>
          <p className="text-muted mt-1 text-[13px] sm:text-sm">Sellers show the real piece on video.</p>
        </div>
        <Link prefetch={false}
          href="/watch"
          className="bg-fill hover:bg-primary/10 inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-bold"
        >
          All videos
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-6">
        {shown.map((reel) => (
          <ReelCard key={reel.id} reel={reel} />
        ))}
      </div>
    </section>
  );
}
