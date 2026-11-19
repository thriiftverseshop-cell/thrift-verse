'use client';

import {
  getAlsoFromStore,
  type WatchPage,
  type WatchProduct,
  type WatchReel,
} from '@/actions/reels';
import FadeImage from '@/_components/common/FadeImage';
import VerifiedBadge from '@/_components/common/VerifiedBadge';
import { shareProduct } from '@/_components/product/share';
import { useCart } from '@/contexts/CartContext';
import { pinTint } from '@/lib/card-layout';
import { loadCached } from '@/lib/session-cache';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { writeWatchQuery } from '@/lib/watch-url';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import { formatProductPrice, getOriginalPrice } from '@/utils/formatPrice';
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Pause,
  Play,
  Search,
  Share,
  ShoppingBag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import AddToCartButton from './AddToCartButton';
import PhoneWatch from './PhoneWatch';
import ReelMedia, { useReelPlayback } from './ReelMedia';
import { useSnapScroller } from './useSnapScroller';
import { useWatchFeed, type WatchFeed, type WatchTab } from './useWatchFeed';
import {
  formatClock,
  setVideoMuted,
  timeAgo,
  useIsDesktop,
  useNow,
  useVideoMuted,
} from './watch-utils';

const TABS: Array<{ id: WatchTab; label: string }> = [
  { id: 'for_you', label: 'For you' },
  { id: 'new', label: 'New today' },
  { id: 'near', label: 'Near me' },
];

// The three columns, shared by every slide and both overlays so they line up:
// filters, the video, and the panel beside it. The video takes the window's
// height, unless the window is too narrow to leave the columns their room.
const VIDEO_WIDTH =
  '[--video-w:min(calc((100dvh-24px)*9/16),calc(100vw-600px))]';
const COLUMNS =
  'grid grid-cols-[minmax(200px,1fr)_var(--video-w)_minmax(400px,1fr)]';

interface WatchScreenProps {
  page: WatchPage;
  /** The video this URL is for; the plain /watch page starts at the top. */
  reelId?: string;
  /** Listings for the panel beside that video, from the server. */
  alsoFromStore?: CatalogueProduct[];
}

// Where the /watch feed was, so coming back from a product returns to it. Empty
// on the first page load, so hydration starts at the top.
let lastReelId: string | null = null;
const rememberReel = (reel: WatchReel) => {
  lastReelId = reel.id;
};

// A video's own URL follows the scrolling, so a refresh or a shared link lands
// on what is in view, without a history entry per video: Back leaves in one step.
const showInAddressBar = (reel: WatchReel) => {
  window.history.replaceState(null, '', `/watch/${reel.id}`);
};

/** The full-screen video feed, on every screen size. Scroll to change video. */
export default function WatchScreen({
  page,
  reelId,
  alsoFromStore,
}: WatchScreenProps) {
  const feed = useWatchFeed(page, !reelId);
  const isDesktop = useIsDesktop();
  // Back from a product re-renders a video's route for the one it first opened
  // on, while the address has moved on with the scrolling. The address wins. (It
  // is reelId itself when hydrating, so the server and browser still agree.)
  const [startId] = useState(() => {
    if (!reelId) return lastReelId;
    if (typeof window === 'undefined') return reelId;
    const fromUrl = window.location.pathname.split('/').pop();
    return feed.visible.some((reel) => reel.id === fromUrl) ? fromUrl! : reelId;
  });
  const onActive = reelId ? showInAddressBar : rememberReel;

  return (
    <>
      <h1 className="sr-only">Watch &amp; shop</h1>
      <p className="sr-only">
        Short videos from sellers showing the real fit, fabric and flaws. Tap a tagged
        piece to buy it.
      </p>

      <div className="hidden lg:block">
        <DesktopWatch
          feed={feed}
          enabled={isDesktop === true}
          startId={startId}
          onActive={onActive}
          firstId={reelId}
          firstAlso={alsoFromStore}
        />
      </div>

      <div className="lg:hidden">
        <PhoneWatch
          feed={feed}
          enabled={isDesktop === false}
          startId={startId}
          onActive={onActive}
        />
      </div>
    </>
  );
}

interface DesktopFeedProps {
  feed: WatchFeed;
  enabled: boolean;
  startId: string | null;
  onActive: (reel: WatchReel) => void;
  firstId?: string;
  firstAlso?: CatalogueProduct[];
}

function DesktopWatch(props: DesktopFeedProps) {
  const { feed, startId } = props;
  const [firstFilter] = useState(feed.filterKey);

  return (
    <div className={`bg-primary text-surface fixed inset-0 z-50 ${VIDEO_WIDTH}`}>
      {/* A new filter arrangement restarts the feed from its first video. */}
      <DesktopFeed
        key={feed.filterKey}
        {...props}
        startId={feed.filterKey === firstFilter ? startId : null}
      />
      <div className={`${COLUMNS} pointer-events-none absolute inset-0`}>
        <FilterRail feed={feed} />
      </div>
    </div>
  );
}

function DesktopFeed({
  feed,
  enabled,
  startId,
  onActive,
  firstId,
  firstAlso,
}: DesktopFeedProps) {
  const { visible, hasMore, loading, loadMore, query } = feed;
  const [start] = useState(() =>
    Math.max(0, visible.findIndex((reel) => reel.id === startId))
  );
  const { boxRef, active, goTo, onScroll, hydrated } = useSnapScroller(
    visible.length,
    start,
    enabled
  );
  const from = hydrated ? 0 : start;
  const reel = visible[Math.min(active, visible.length - 1)];

  useEffect(() => {
    if (enabled && reel) onActive(reel);
  }, [enabled, reel, onActive]);

  const nearEnd = active >= visible.length - 3;
  useEffect(() => {
    if (enabled && hasMore && nearEnd) loadMore();
  }, [enabled, hasMore, nearEnd, loadMore, visible.length]);

  // The panel's other listings load as each video comes into view, once.
  const [also, setAlso] = useState<Record<string, CatalogueProduct[]>>(() =>
    firstId && firstAlso ? { [firstId]: firstAlso } : {}
  );
  useEffect(() => {
    if (!enabled || !reel || also[reel.id]) return;
    const { id, author, products } = reel;
    const save = (items: CatalogueProduct[]) =>
      setAlso((prev) => ({ ...prev, [id]: items }));
    loadCached(`watch-also:${id}`, () =>
      getAlsoFromStore(author.id, products.map((p) => p.id))
    )
      .then(save)
      .catch(() => save([]));
  }, [enabled, reel, also]);

  return (
    <>
      <div
        ref={boxRef}
        onScroll={onScroll}
        className="hide-scrollbar h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain"
      >
        {visible.slice(from).map((item, i) => (
          <PlayerSlide
            key={item.id}
            reel={item}
            active={enabled && i + from === active}
            ready={enabled && i + from === active + 1}
          />
        ))}
        {visible.length === 0 ? (
          <div className={`${COLUMNS} h-full`}>
            <div
              className={`bg-surface/10 col-start-2 flex aspect-[9/16] flex-col items-center justify-center self-center rounded-[28px] px-8 text-center ${
                loading || hasMore ? 'animate-pulse' : ''
              }`}
            >
              {!loading && !hasMore && (
                <>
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
        ) : (
          (loading || hasMore) && (
            <div className={`${COLUMNS} h-full snap-start`}>
              <div className="bg-surface/10 col-start-2 aspect-[9/16] animate-pulse self-center rounded-[28px]" />
            </div>
          )
        )}
      </div>

      {/* Stays put while the videos slide past behind it. */}
      <div className={`${COLUMNS} pointer-events-none absolute inset-0`}>
        <div className="col-start-3 flex min-h-0 flex-col gap-2 py-3 pr-5 pl-3.5">
          <div className="flex justify-end">
            <CartLink />
          </div>
          {reel && (
            <div className="flex min-h-0 flex-1 items-center gap-3.5">
              <div className="pointer-events-auto flex shrink-0 flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => goTo(active - 1)}
                  disabled={active === 0}
                  aria-label="Previous video"
                  className={`${SIDE_BUTTON} bg-surface/12 text-surface cursor-pointer disabled:cursor-default disabled:opacity-40`}
                >
                  <ChevronUp className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(active + 1)}
                  disabled={active >= visible.length - 1}
                  aria-label="Next video"
                  className={`${SIDE_BUTTON} bg-surface text-primary cursor-pointer disabled:cursor-default disabled:opacity-40`}
                >
                  <ChevronDown className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    shareProduct(
                      `${window.location.origin}/watch/${reel.id}`,
                      reel.products[0].title
                    )
                  }
                  aria-label="Share video"
                  className={`${SIDE_BUTTON} bg-surface/12 text-surface mt-3 cursor-pointer`}
                >
                  <Share className="h-[19px] w-[19px]" aria-hidden />
                </button>
              </div>
              <ShopPanel reel={reel} alsoFromStore={also[reel.id]} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function CartLink() {
  const { isInitialized, getTotalItemsCount } = useCart();
  const count = isInitialized ? getTotalItemsCount() : 0;

  return (
    <Link
      href="/cart"
      aria-label={count > 0 ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart'}
      className="bg-surface/12 text-surface pointer-events-auto relative flex h-11 w-11 items-center justify-center rounded-full"
    >
      <ShoppingBag className="h-5 w-5" strokeWidth={2} aria-hidden />
      {count > 0 && (
        <span
          aria-hidden
          className="bg-secondary text-primary absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-extrabold"
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}

function FilterRail({ feed }: { feed: WatchFeed }) {
  const router = useRouter();
  const [text, setText] = useState(feed.query);
  const [syncedQuery, setSyncedQuery] = useState(feed.query);
  if (feed.query !== syncedQuery) {
    setSyncedQuery(feed.query);
    setText(feed.query);
  }

  const search = (query: string) => {
    if (window.location.pathname === '/watch') writeWatchQuery(query);
    else router.push(query ? `/watch?q=${encodeURIComponent(query)}` : '/watch');
  };

  const near = feed.tab === 'near';
  const chips = near
    ? { label: 'District', names: feed.districts, on: feed.district, pick: feed.selectDistrict }
    : { label: 'Category', names: feed.categories, on: feed.category, pick: feed.selectCategory };

  return (
    <div className="hide-scrollbar pointer-events-auto flex min-h-0 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex items-center gap-2.5">
        <Link href="/" aria-label="Thriftverse home" className="shrink-0 rounded-full">
          <Image src="/images/fav-icon.png" alt="" width={44} height={44} className="h-11 w-11" />
        </Link>
        <Link
          href="/shop"
          className="bg-surface/12 inline-flex h-11 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-semibold"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.2} aria-hidden />
          Shop
        </Link>
      </div>

      <form
        role="search"
        action="/watch"
        method="get"
        onSubmit={(e) => {
          e.preventDefault();
          search(text.trim());
        }}
      >
        <label className="bg-surface/12 focus-within:ring-surface/40 flex h-11 items-center gap-2.5 rounded-full px-4 focus-within:ring-2">
          <Search className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden />
          <span className="sr-only">Search videos</span>
          <input
            type="search"
            name="q"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              // The field's own clear button has no submit to follow it.
              if (!e.target.value && feed.query) search('');
            }}
            placeholder="Search videos"
            enterKeyHint="search"
            autoComplete="off"
            className="placeholder:text-surface/70 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
      </form>

      <div role="tablist" aria-label="Feed" className="bg-surface/12 flex flex-col gap-0.5 self-start rounded-[22px] p-1 xl:flex-row xl:rounded-full">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={feed.tab === id}
            onClick={() => feed.selectTab(id)}
            className={`h-9 cursor-pointer rounded-full px-3.5 text-left text-[13px] whitespace-nowrap ${
              feed.tab === id ? 'bg-surface text-primary font-bold' : 'font-semibold'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="group" aria-label={chips.label} className="flex flex-wrap gap-1.5">
        <RailChip on={!chips.on} onClick={() => chips.pick(null)}>
          {near ? 'All districts' : 'All'}
        </RailChip>
        {chips.names.map((name) => (
          <RailChip key={name} on={chips.on === name} onClick={() => chips.pick(name)}>
            {name}
          </RailChip>
        ))}
      </div>

      <Link
        href="/qr-redirect"
        className="text-surface/80 hover:text-surface mt-auto pt-4 text-[13px] leading-snug font-semibold underline underline-offset-2"
      >
        Sell faster with a video: post one in the app
      </Link>
    </div>
  );
}

function RailChip({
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
      className={`h-9 cursor-pointer rounded-full px-3.5 text-[13px] ${
        on ? 'bg-surface text-primary font-bold' : 'bg-surface/12 font-semibold'
      }`}
    >
      {children}
    </button>
  );
}

const OVERLAY_BUTTON =
  'bg-surface/18 text-surface flex h-11 w-11 cursor-pointer items-center justify-center rounded-full backdrop-blur-sm';
const SIDE_BUTTON = 'flex h-12 w-12 items-center justify-center rounded-full';

function PlayerSlide({
  reel,
  active,
  ready,
}: {
  reel: WatchReel;
  active: boolean;
  ready: boolean;
}) {
  const playback = useReelPlayback();
  const muted = useVideoMuted();
  const { paused, time, togglePlay } = playback;
  const duration = time.duration || reel.duration_ms / 1000;
  const tagged = reel.products[0];

  return (
    <div className={`${COLUMNS} h-full snap-start snap-always`}>
      <article className="bg-primary relative col-start-2 aspect-[9/16] self-center overflow-hidden rounded-[28px]">
        <ReelMedia reel={reel} active={active} ready={ready} playback={playback} sizes="500px" />

        <div aria-hidden className="from-primary/55 pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3.5">
          <div className="bg-surface/30 h-[3px] rounded-sm">
            <div
              className="bg-surface h-[3px] rounded-sm"
              style={{ width: `${time.duration ? (time.current / time.duration) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="absolute inset-x-3.5 top-7 flex justify-between">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={paused ? 'Play' : 'Pause'}
            className={OVERLAY_BUTTON}
          >
            {paused ? (
              <Play className="h-4 w-4 fill-current" aria-hidden />
            ) : (
              <Pause className="h-4 w-4 fill-current" aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={() => setVideoMuted(!muted)}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className={OVERLAY_BUTTON}
          >
            {muted ? (
              <VolumeX className="h-[18px] w-[18px]" aria-hidden />
            ) : (
              <Volume2 className="h-[18px] w-[18px]" aria-hidden />
            )}
          </button>
        </div>

        <div className="from-primary/75 pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-start gap-3 bg-linear-to-t to-transparent px-3.5 pt-16 pb-[18px]">
          <Link
            href={`/product/${tagged.id}`}
            className="bg-surface text-primary pointer-events-auto inline-flex h-9 max-w-full items-center gap-1.5 rounded-full pr-3 pl-1.5 text-xs font-bold"
          >
            <span className="bg-tint-butter relative block h-6 w-6 shrink-0 overflow-hidden rounded-md">
              {tagged.cover_image && (
                <FadeImage src={tagged.cover_image} alt="" className="object-cover" sizes="24px" />
              )}
            </span>
            <span className="truncate">
              {tagged.title} · {formatProductPrice(tagged.price, tagged.currency)}
            </span>
          </Link>
          <p className="text-surface px-0.5 text-sm leading-[1.45]">
            {reel.caption && <span className="line-clamp-2">{reel.caption}</span>}
            <span className="text-surface/80 text-xs">
              {formatClock(time.current)} / {formatClock(duration)}
            </span>
          </p>
        </div>
      </article>
    </div>
  );
}

const PANEL_HEADING = 'text-muted text-[13px] tracking-[0.06em] uppercase';

function ShopPanel({
  reel,
  alsoFromStore,
}: {
  reel: WatchReel;
  /** Undefined while they load. */
  alsoFromStore?: CatalogueProduct[];
}) {
  const now = useNow();
  const { author } = reel;
  const meta = [
    author.district,
    now !== null ? `posted ${timeAgo(reel.created_at, now)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      aria-label="Shop this video"
      data-own-scroll
      className="bg-surface text-primary hide-scrollbar flex max-h-full min-w-0 flex-1 flex-col gap-[18px] overflow-y-auto overscroll-contain rounded-[28px] p-[22px] pointer-events-auto max-w-[380px]"
    >
      {author.name && (
        <div className="flex items-center gap-3">
          <span className="bg-tint-slate relative block h-11 w-11 shrink-0 overflow-hidden rounded-full">
            {author.avatar?.startsWith('http') && (
              <FadeImage src={author.avatar} alt="" className="object-cover" sizes="44px" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <b className="truncate">{author.name}</b>
              {author.is_verified && <VerifiedBadge className="h-4 w-4" />}
            </div>
            {meta && <div className="text-muted truncate text-[13px]">{meta}</div>}
          </div>
          {author.username && (
            <a
              href={getStorefrontUrl(author.username)}
              className="bg-fill flex h-10 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold"
            >
              Visit
            </a>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <b className={PANEL_HEADING}>In this video</b>
        {reel.products.map((product) => (
          <TaggedProduct key={product.id} product={product} />
        ))}
      </div>

      {alsoFromStore === undefined ? (
        <div aria-hidden className="border-border grid grid-cols-3 gap-2 border-t pt-4">
          {[0, 1, 2].map((i) => (
            <span key={i} className="bg-fill aspect-[3/4] animate-pulse rounded-xl" />
          ))}
        </div>
      ) : alsoFromStore.length > 0 && (
        <div className="border-border flex flex-col gap-2.5 border-t pt-4">
          <b className={PANEL_HEADING}>Also from this store</b>
          <div className="grid grid-cols-3 gap-2">
            {alsoFromStore.map((product) => (
              <Link key={product.id} href={`/product/${product.id}`} className="flex flex-col gap-1.5">
                <span className={`${pinTint(product.id)} relative block aspect-[3/4] overflow-hidden rounded-xl`}>
                  {product.cover_image && (
                    <FadeImage src={product.cover_image} alt={product.title} className="object-cover" sizes="110px" />
                  )}
                </span>
                <b className="text-deal text-xs">
                  {formatProductPrice(product.price, product.store?.currency || 'NPR')}
                </b>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="bg-tint-sage rounded-[20px] px-4 py-3.5 text-[13px] leading-normal">
        <b>Thriftverse Guarantee.</b> Order as a guest, pay on delivery, and get a refund if
        it isn’t as shown in the video.
      </div>
    </section>
  );
}

function TaggedProduct({ product }: { product: WatchProduct }) {
  const original = getOriginalPrice(product.details, product.price);
  const brand = product.details.brand;
  const meta = [
    product.details.size,
    product.condition,
    product.availability_count === 1 ? 'Only one' : `${product.availability_count} available`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <div className="flex items-start gap-3.5">
        <span className="bg-tint-butter relative block h-[116px] w-[92px] shrink-0 overflow-hidden rounded-2xl">
          {product.cover_image && (
            <FadeImage src={product.cover_image} alt="" className="object-cover" sizes="92px" />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {brand && <span className="text-[13px] font-bold">{brand}</span>}
          <Link href={`/product/${product.id}`} className="text-lg font-extrabold tracking-[-0.02em]">
            {product.title}
          </Link>
          <span>
            <b className="text-deal text-lg">{formatProductPrice(product.price, product.currency)}</b>{' '}
            {original && (
              <s className="text-deal-was ml-1 text-[13px]">{original.toLocaleString('en-US')}</s>
            )}
          </span>
          <span className="text-muted text-[13px]">{meta}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link
          href={`/product/${product.id}`}
          className="bg-fill flex h-12 items-center justify-center rounded-full text-sm font-bold"
        >
          View details
        </Link>
        <AddToCartButton product={product} className="bg-primary text-surface h-12 rounded-full text-sm font-bold" />
      </div>
    </>
  );
}
