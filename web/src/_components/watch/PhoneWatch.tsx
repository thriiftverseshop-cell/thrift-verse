'use client';

import type { WatchProduct, WatchReel } from '@/actions/reels';
import TrackOnView from '@/_components/analytics/TrackOnView';
import AppNav from '@/_components/common/AppNav';
import FadeImage from '@/_components/common/FadeImage';
import VerifiedBadge from '@/_components/common/VerifiedBadge';
import { shareProduct } from '@/_components/product/share';
import { usePlatformOffers } from '@/hooks/usePlatformOffers';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { productBrandName } from '@/lib/brands';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import { formatProductPrice, getDisplayPrice } from '@/utils/formatPrice';
import { Play, Share, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import AddToCartButton from './AddToCartButton';
import ReelMedia, { useReelPlayback } from './ReelMedia';
import { useSnapScroller } from './useSnapScroller';
import type { WatchFeed, WatchTab } from './useWatchFeed';
import { setVideoMuted, useVideoMuted } from './watch-utils';

const TABS: Array<{ id: WatchTab; label: string }> = [
  { id: 'for_you', label: 'For you' },
  { id: 'new', label: 'New' },
  { id: 'near', label: 'Near me' },
];

const GLASS = 'bg-surface/16 text-surface';

/** The phone's Watch screen: one video at a time, swiped upwards. */
export default function PhoneWatch({
  feed,
  enabled,
  startId = null,
  onActive,
}: {
  feed: WatchFeed;
  /** False on desktop, where this layout is hidden and must not play. */
  enabled: boolean;
  /** The video to open on; changing a filter restarts from the top instead. */
  startId?: string | null;
  /** Told which video is on screen. Must be a stable function. */
  onActive?: (reel: WatchReel) => void;
}) {
  const muted = useVideoMuted();
  const [firstFilter] = useState(feed.filterKey);
  const chips =
    feed.tab === 'near'
      ? { label: 'District', all: 'All', names: feed.districts, on: feed.district, pick: feed.selectDistrict }
      : { label: 'Category', all: 'All', names: feed.categories, on: feed.category, pick: feed.selectCategory };

  return (
    <div className="bg-primary text-surface fixed inset-0 z-50 flex flex-col">
      <div className="relative min-h-0 flex-1">
        <Slides
          key={feed.filterKey}
          feed={feed}
          enabled={enabled}
          startId={feed.filterKey === firstFilter ? startId : null}
          onActive={onActive}
        />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between">
          <div role="tablist" aria-label="Feed" className="bg-surface/16 flex gap-0.5 rounded-full p-[3px] backdrop-blur-sm">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={feed.tab === id}
                onClick={() => feed.selectTab(id)}
                className={`h-9 cursor-pointer rounded-full px-3.5 text-[13px] ${
                  feed.tab === id ? 'bg-surface text-primary font-bold' : 'text-surface font-semibold'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setVideoMuted(!muted)}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className={`${GLASS} flex h-11 w-11 cursor-pointer items-center justify-center rounded-full backdrop-blur-sm`}
          >
            {muted ? (
              <VolumeX className="h-[18px] w-[18px]" aria-hidden />
            ) : (
              <Volume2 className="h-[18px] w-[18px]" aria-hidden />
            )}
          </button>
        </div>

        <div
          role="group"
          aria-label={chips.label}
          className="hide-scrollbar absolute top-[64px] right-0 left-3 flex gap-1.5 overflow-x-auto"
        >
          <Chip on={!chips.on} onClick={() => chips.pick(null)}>
            {chips.all}
          </Chip>
          {chips.names.map((name) => (
            <Chip key={name} on={chips.on === name} onClick={() => chips.pick(name)}>
              {name}
            </Chip>
          ))}
        </div>
      </div>

      <AppNav active="watch" tone="dark" className="shrink-0" />
    </div>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-8 shrink-0 cursor-pointer rounded-full px-3 text-xs backdrop-blur-sm ${
        on ? 'bg-surface text-primary font-bold' : `${GLASS} font-semibold`
      }`}
    >
      {children}
    </button>
  );
}

function Slides({
  feed,
  enabled,
  startId,
  onActive,
}: {
  feed: WatchFeed;
  enabled: boolean;
  startId: string | null;
  onActive?: (reel: WatchReel) => void;
}) {
  const { visible, hasMore, loading, loadMore, query } = feed;
  const [start] = useState(() =>
    Math.max(0, visible.findIndex((reel) => reel.id === startId))
  );
  const { boxRef, active, onScroll, hydrated } = useSnapScroller(
    visible.length,
    start,
    enabled
  );
  const from = hydrated ? 0 : start;

  // Keep the next videos ready, and keep looking while a filter leaves few.
  const nearEnd = active >= visible.length - 3;
  useEffect(() => {
    if (enabled && hasMore && nearEnd) loadMore();
  }, [enabled, hasMore, nearEnd, loadMore, visible.length]);

  const onScreen = visible[active];
  useEffect(() => {
    if (enabled && onScreen) onActive?.(onScreen);
  }, [enabled, onScreen, onActive]);

  if (visible.length === 0) {
    return (
      <div className="h-full">
        <div
          className={`bg-surface/10 text-surface flex h-full flex-col items-center justify-center px-8 text-center ${
            loading || hasMore ? 'animate-pulse' : ''
          }`}
        >
          {!loading && !hasMore && (
            <>
              {/* Both layouts are in the page; only the one in use counts. */}
              {enabled && <TrackOnView event={ClarityEvents.EMPTY_STATE_SEEN} />}
              {enabled && query && <TrackOnView event={ClarityEvents.SEARCH_NO_RESULTS} />}
              <b className="text-lg">No videos here yet</b>
              <p className="mt-2 text-sm opacity-80">
                {query
                  ? 'Nothing matches that search. Try another word.'
                  : 'Sellers post new videos every day. Try another category.'}
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={boxRef}
      onScroll={onScroll}
      className="hide-scrollbar h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain"
    >
      {visible.slice(from).map((reel, i) => (
        <Slide
          key={reel.id}
          reel={reel}
          active={enabled && i + from === active}
          ready={enabled && i + from === active + 1}
        />
      ))}
      {(loading || hasMore) && (
        <div className="bg-surface/10 h-full snap-start animate-pulse" />
      )}
    </div>
  );
}

function Slide({
  reel,
  active,
  ready,
}: {
  reel: WatchReel;
  active: boolean;
  ready: boolean;
}) {
  const playback = useReelPlayback();
  const { paused, time } = playback;
  const progress = time.duration ? (time.current / time.duration) * 100 : 0;
  const many = reel.products.length > 1;
  const share = () =>
    shareProduct(
      `${window.location.origin}/watch/${reel.id}`,
      reel.products[0].title,
      'reel'
    );

  return (
    <div className="h-full snap-start snap-always">
      <article className="bg-primary text-surface relative h-full overflow-hidden">
        <ReelMedia reel={reel} active={active} ready={ready} playback={playback} sizes="100vw" />

        {/* Keeps the white controls readable over a bright video. */}
        <div aria-hidden className="from-primary/55 pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b to-transparent" />

        {active && paused && (
          <span
            aria-hidden
            className="bg-primary/55 pointer-events-none absolute top-[38%] left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
          >
            <Play className="h-7 w-7 fill-current" />
          </span>
        )}

        <div className="from-primary/75 pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2.5 bg-linear-to-t via-primary/40 to-transparent pt-16">
          <div className="flex items-end gap-3 px-3.5">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <b className="flex items-center gap-1 text-sm">
                <span className="truncate">
                  {[reel.author.name, reel.author.district].filter(Boolean).join(' · ')}
                </span>
                {reel.author.is_verified && <VerifiedBadge className="h-4 w-4" />}
              </b>
              {reel.caption && (
                <span className="line-clamp-2 text-[13px] leading-[1.45]">{reel.caption}</span>
              )}
            </div>
            <div className="pointer-events-auto -mr-1 flex shrink-0 flex-col gap-3">
              {reel.author.username && (
                <a
                  href={getStorefrontUrl(reel.author.username)}
                  aria-label={`Visit ${reel.author.name ?? 'store'}`}
                  className="bg-tint-slate border-surface relative block h-11 w-11 overflow-hidden rounded-full border-2"
                >
                  {reel.author.avatar?.startsWith('http') && (
                    <FadeImage src={reel.author.avatar} alt="" className="object-cover" sizes="44px" />
                  )}
                </a>
              )}
              <button
                type="button"
                onClick={share}
                aria-label="Share"
                className={`${GLASS} flex h-11 w-11 cursor-pointer items-center justify-center rounded-full`}
              >
                <Share className="h-[18px] w-[18px]" aria-hidden />
              </button>
            </div>
          </div>

          <div className="bg-surface/30 mx-3.5 h-[3px] rounded-sm">
            <div className="bg-surface h-[3px] rounded-sm" style={{ width: `${progress}%` }} />
          </div>

          <div
            className={`hide-scrollbar pointer-events-auto flex gap-2 px-2.5 pb-2.5 ${
              many ? 'snap-x snap-mandatory overflow-x-auto' : ''
            }`}
          >
            {reel.products.map((product) => (
              <ProductCard key={product.id} product={product} many={many} />
            ))}
          </div>
        </div>

      </article>
    </div>
  );
}

function ProductCard({ product, many }: { product: WatchProduct; many: boolean }) {
  // Same price as the site's ProductCard: a live Thriftverse offer, else the
  // seller's deal; no offer on a sold piece.
  const liveOffers = usePlatformOffers();
  const shown = getDisplayPrice(product, product.availability_count > 0 ? liveOffers : null);
  const original = shown.wasPrice;
  // The picked brand (app migration 075), else the seller's old answer.
  const brand = productBrandName(product, { legacyKeys: false });
  const meta = [product.details.size, product.condition].filter(Boolean).join(' · ');

  return (
    <div
      className={`bg-surface text-primary flex flex-col gap-2.5 rounded-[22px] p-3 ${
        many ? 'w-[88%] shrink-0 snap-center' : 'w-full'
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="bg-tint-sand relative block h-[66px] w-[54px] shrink-0 overflow-hidden rounded-xl">
          {product.cover_image && (
            <FadeImage src={product.cover_image} alt="" className="object-cover" sizes="54px" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          {brand && <span className="block truncate text-[11px] font-bold">{brand}</span>}
          <div className="truncate text-[15px] font-extrabold">{product.title}</div>
          <div className="truncate text-sm">
            <b className="text-deal">{formatProductPrice(shown.price, product.currency)}</b>{' '}
            {original && (
              <s className="text-deal-was text-xs">{original.toLocaleString('en-US')}</s>
            )}{' '}
            {meta && <span className="text-muted text-xs">· {meta}</span>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link
          href={`/product/${product.id}`}
          onClick={() => trackClarity(ClarityEvents.REEL_PRODUCT_TAPPED)}
          className="bg-fill flex h-11 items-center justify-center rounded-full text-sm font-bold"
        >
          Details
        </Link>
        <AddToCartButton product={product} className="bg-primary text-surface h-11 rounded-full text-sm font-bold" />
      </div>
    </div>
  );
}
