'use client';

import type { WatchPage, WatchProduct, WatchReel } from '@/actions/reels';
import TrackOnView from '@/_components/analytics/TrackOnView';
import FadeImage from '@/_components/common/FadeImage';
import Header from '@/_components/common/Header';
import VerifiedBadge from '@/_components/common/VerifiedBadge';
import { copyLink, shareProduct } from '@/_components/product/share';
import { useCart } from '@/contexts/CartContext';
import { usePlatformOffers } from '@/hooks/usePlatformOffers';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { writeWatchQuery } from '@/lib/watch-url';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import { formatProductPrice, getDisplayPrice } from '@/utils/formatPrice';
import {
  ChevronDown,
  ChevronUp,
  Link2,
  Pause,
  Play,
  Share2,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import AddToCartButton from './AddToCartButton';
import PhoneWatch from './PhoneWatch';
import ReelMedia, { useReelPlayback } from './ReelMedia';
import { useSnapScroller } from './useSnapScroller';
import { useWatchFeed, type WatchFeed } from './useWatchFeed';
import {
  formatClock,
  setVideoMuted,
  timeAgo,
  useIsDesktop,
  useNow,
  useVideoMuted,
} from './watch-utils';

// The video's size on desktop: as tall as the window allows under the header,
// up to 860px, always 9:16. The video is the page's focus, so it gets the room.
const VIDEO_SIZE =
  '[--vid-h:min(860px,calc(100dvh-112px))] [--vid-w:calc(var(--vid-h)*9/16)]';

interface WatchScreenProps {
  page: WatchPage;
  /** The video this URL is for; the plain /watch page starts at the top. */
  reelId?: string;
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

/**
 * Watch & shop. Phones get the full-screen swipe feed; desktop gets the
 * canvas's "8 · Reels" page: the video in the middle, its controls beside it
 * and the tagged piece in a panel on the right.
 */
export default function WatchScreen({ page, reelId }: WatchScreenProps) {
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
}

function DesktopWatch(props: DesktopFeedProps) {
  const { feed, startId } = props;
  const router = useRouter();
  const [firstFilter] = useState(feed.filterKey);

  const search = (query: string) => {
    if (window.location.pathname === '/watch') writeWatchQuery(query);
    else router.push(query ? `/watch?q=${encodeURIComponent(query)}` : '/watch');
  };

  return (
    <div className={`bg-surface text-primary flex h-dvh flex-col overflow-hidden ${VIDEO_SIZE}`}>
      <Header
        position="sticky"
        seamless
        search={{
          placeholder: 'Search videos: try-ons, denim, sneakers…',
          query: feed.query,
          onSearch: search,
        }}
      />
      {/* A new filter arrangement restarts the feed from its first video. */}
      <DesktopFeed
        key={feed.filterKey}
        {...props}
        startId={feed.filterKey === firstFilter ? startId : null}
      />
    </div>
  );
}

const SIDE_BUTTON = 'flex h-12 w-12 items-center justify-center rounded-full';
const SIDE_ACTION = 'flex cursor-pointer flex-col items-center gap-1 text-[11px] font-semibold';

function DesktopFeed({ feed, enabled, startId, onActive }: DesktopFeedProps) {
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

  // The shop sheet belongs to one video: it closes when the next one lands.
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  const sheetOpen = Boolean(reel && sheetFor === reel.id);
  const openSheet = () => {
    if (!reel) return;
    trackClarity(ClarityEvents.REEL_SHOP_OPENED);
    setSheetFor(reel.id);
  };
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetFor(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);

  const position = `Reel ${active + 1}${hasMore ? '' : ` of ${visible.length}`}`;

  return (
    <main className="flex min-h-0 flex-1 items-start justify-center gap-5 px-5 pt-2 pb-5">
      <div className="bg-primary text-surface relative h-[var(--vid-h)] w-[var(--vid-w)] shrink-0 overflow-hidden rounded-[28px]">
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
              position={i + from === active ? position : `Reel ${i + from + 1}`}
              onShop={openSheet}
            />
          ))}
          {visible.length === 0 ? (
            <div
              className={`flex h-full flex-col items-center justify-center px-8 text-center ${
                loading || hasMore ? 'bg-surface/10 animate-pulse' : ''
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
          ) : (
            (loading || hasMore) && <div className="bg-surface/10 h-full animate-pulse snap-start" />
          )}
        </div>

        {reel && sheetOpen && <ShopSheet reel={reel} onClose={() => setSheetFor(null)} />}
      </div>

      <div className="flex h-[var(--vid-h)] w-16 shrink-0 flex-col items-center justify-between">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => goTo(active - 1)}
            disabled={active === 0}
            aria-label="Previous video"
            className={`${SIDE_BUTTON} bg-fill text-primary cursor-pointer disabled:cursor-default disabled:opacity-40`}
          >
            <ChevronUp className="h-5 w-5" strokeWidth={2.2} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => goTo(active + 1)}
            disabled={active >= visible.length - 1}
            aria-label="Next video"
            className={`${SIDE_BUTTON} bg-primary text-surface cursor-pointer disabled:cursor-default disabled:opacity-40`}
          >
            <ChevronDown className="h-5 w-5" strokeWidth={2.2} aria-hidden />
          </button>
        </div>

        {reel && (
          <div className="flex flex-col items-center gap-4">
            {reel.author.username && (
              <a
                href={getStorefrontUrl(reel.author.username)}
                aria-label={`Open store ${reel.author.name ?? reel.author.username}`}
                className={SIDE_ACTION}
              >
                <StoreAvatar reel={reel} className="h-12 w-12 shadow-[0_0_0_2px_#FFFFFF,0_0_0_4px_#C98F4E]" />
                Store
              </a>
            )}
            <button type="button" onClick={openSheet} className={SIDE_ACTION}>
              <span className={`${SIDE_BUTTON} bg-fill relative`}>
                <ShoppingBag className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden />
                <span className="bg-secondary text-primary absolute -top-0.5 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-extrabold">
                  {reel.products.length}
                </span>
              </span>
              Shop
            </button>
            <button
              type="button"
              onClick={() =>
                shareProduct(`${window.location.origin}/watch/${reel.id}`, reel.products[0].title, 'reel')
              }
              className={SIDE_ACTION}
            >
              <span className={`${SIDE_BUTTON} bg-fill`}>
                <Share2 className="h-[21px] w-[21px]" strokeWidth={2} aria-hidden />
              </span>
              Share
            </button>
            <button
              type="button"
              onClick={() => copyLink(`${window.location.origin}/watch/${reel.id}`, 'reel')}
              className={SIDE_ACTION}
            >
              <span className={`${SIDE_BUTTON} bg-fill`}>
                <Link2 className="h-[21px] w-[21px]" strokeWidth={2} aria-hidden />
              </span>
              Copy link
            </button>
          </div>
        )}
      </div>

      <aside
        aria-label="Shop this reel"
        data-own-scroll
        className="hide-scrollbar flex max-h-[var(--vid-h)] w-[320px] shrink-0 flex-col gap-3.5 overflow-y-auto overscroll-contain"
      >
        {reel ? (
          <ShopPanel reel={reel} onSeeAll={openSheet} />
        ) : (
          <span aria-hidden className="bg-fill block aspect-square w-full animate-pulse rounded-3xl" />
        )}
      </aside>
    </main>
  );
}

function StoreAvatar({ reel, className }: { reel: WatchReel; className: string }) {
  const { author } = reel;
  const initials = (author.name ?? author.username ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
  return (
    <span
      className={`bg-tint-rose text-primary relative flex shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-extrabold ${className}`}
    >
      {author.avatar?.startsWith('http') ? (
        <FadeImage src={author.avatar} alt="" className="object-cover" sizes="48px" />
      ) : (
        initials
      )}
    </span>
  );
}

const OVERLAY_BUTTON =
  'bg-primary/30 text-surface flex h-10 w-10 cursor-pointer items-center justify-center rounded-full backdrop-blur-sm';

function PlayerSlide({
  reel,
  active,
  ready,
  position,
  onShop,
}: {
  reel: WatchReel;
  active: boolean;
  ready: boolean;
  position: string;
  onShop: () => void;
}) {
  const playback = useReelPlayback();
  const muted = useVideoMuted();
  const now = useNow();
  const { paused, time, togglePlay } = playback;
  const duration = time.duration || reel.duration_ms / 1000;
  const [first] = reel.products;
  // Same price as ProductCard: a live Thriftverse offer, else the seller's
  // deal; no offer on a sold piece.
  const liveOffers = usePlatformOffers();
  const firstShown = getDisplayPrice(first, first.availability_count > 0 ? liveOffers : null);
  const firstOriginal = firstShown.wasPrice;
  const { author } = reel;
  const authorMeta = [
    author.username && `@${author.username}`,
    author.district,
    now !== null ? timeAgo(reel.created_at, now) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="relative h-full snap-start snap-always overflow-hidden">
      <ReelMedia reel={reel} active={active} ready={ready} playback={playback} sizes="440px" />

      <div aria-hidden className="from-primary/55 pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b to-transparent" />
      <div className="pointer-events-none absolute inset-x-3.5 top-3">
        <div className="bg-surface/35 h-[3px] overflow-hidden rounded-sm">
          <div
            className="bg-surface h-full"
            style={{ width: `${time.duration ? (time.current / time.duration) * 100 : 0}%` }}
          />
        </div>
      </div>
      <div className="absolute inset-x-3.5 top-[26px] flex items-center justify-between">
        <span className="bg-primary/30 flex h-[30px] items-center rounded-full px-3 text-xs font-bold backdrop-blur-sm">
          {position}
        </span>
        <span className="flex gap-2">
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
              <VolumeX className="h-5 w-5" aria-hidden />
            ) : (
              <Volume2 className="h-5 w-5" aria-hidden />
            )}
          </button>
        </span>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2.5 bg-linear-to-t from-black/60 to-transparent px-[18px] pt-24 pb-[18px]">
        {author.username ? (
          <a
            href={getStorefrontUrl(author.username)}
            className="pointer-events-auto flex items-center gap-2.5 self-start"
          >
            <StoreAvatar reel={reel} className="h-9 w-9 shadow-[0_0_0_2px_#FFFFFF]" />
            <span className="flex flex-col leading-tight">
              <b className="flex items-center gap-1 text-[15px]">
                {author.name ?? author.username}
                {author.is_verified && <VerifiedBadge className="h-4 w-4" />}
              </b>
              <span className="text-xs opacity-85">{authorMeta}</span>
            </span>
          </a>
        ) : null}
        {reel.caption && (
          <p className="line-clamp-3 text-sm leading-[1.45] [text-shadow:0_1px_2px_rgba(0,0,0,0.3)]">
            {reel.caption}
          </p>
        )}
        <span className="text-xs opacity-90">
          {formatClock(time.current)} / {formatClock(duration)}
        </span>
        <button
          type="button"
          onClick={onShop}
          className="bg-surface/96 text-primary pointer-events-auto flex w-full cursor-pointer items-center gap-2.5 rounded-[18px] p-2 text-left"
        >
          <span className="bg-tint-rose relative block h-14 w-12 shrink-0 overflow-hidden rounded-xl">
            {first.cover_image && (
              <FadeImage src={first.cover_image} alt="" className="object-cover" sizes="48px" />
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="truncate text-sm">{first.title}</b>
            <span className="text-[13px]">
              <b className={firstOriginal ? 'text-deal' : ''}>
                {formatProductPrice(firstShown.price, first.currency)}
              </b>{' '}
              {firstOriginal && (
                <s className="text-deal-was text-xs">{firstOriginal.toLocaleString('en-IN')}</s>
              )}
              {reel.products.length > 1 && (
                <span className="text-muted text-xs"> · +{reel.products.length - 1} more</span>
              )}
            </span>
          </span>
          <span className="bg-primary text-surface flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold">
            <ShoppingBag className="h-4 w-4" strokeWidth={2} aria-hidden />
            Shop
          </span>
        </button>
      </div>
    </article>
  );
}

const productMeta = (product: WatchProduct, district?: string | null) =>
  [
    product.details.size && `Size ${product.details.size}`,
    product.condition,
    district,
  ]
    .filter(Boolean)
    .join(' · ');

/** The first tagged piece beside the video, with a photo kept modest so the
 * video stays the focus. */
function ShopPanel({ reel, onSeeAll }: { reel: WatchReel; onSeeAll: () => void }) {
  const [first] = reel.products;
  const liveOffers = usePlatformOffers();
  const shown = getDisplayPrice(first, first.availability_count > 0 ? liveOffers : null);
  const original = shown.wasPrice;
  const count = reel.products.length;

  return (
    <>
      <b className="text-[15px]">Shop this reel</b>
      <Link
        href={`/product/${first.id}`}
        aria-label={`View ${first.title}`}
        onClick={() => trackClarity(ClarityEvents.REEL_PRODUCT_TAPPED)}
        className="bg-tint-rose relative block aspect-square w-full shrink-0 overflow-hidden rounded-3xl"
      >
        {first.cover_image && (
          <FadeImage src={first.cover_image} alt="" className="object-cover hover:opacity-95" sizes="320px" />
        )}
        {first.availability_count === 1 && (
          <span className="bg-surface absolute top-3 left-3 flex h-7 items-center rounded-full px-2.5 text-xs font-bold">
            One of a kind
          </span>
        )}
      </Link>
      <div className="flex flex-col gap-1">
        <Link
          href={`/product/${first.id}`}
          onClick={() => trackClarity(ClarityEvents.REEL_PRODUCT_TAPPED)}
          className="text-xl font-bold tracking-[-0.02em]"
        >
          {first.title}
        </Link>
        <span className="text-muted text-[13px]">{productMeta(first, reel.author.district)}</span>
        <span className="mt-1 text-lg">
          <b className={original ? 'text-deal' : ''}>{formatProductPrice(shown.price, first.currency)}</b>{' '}
          {original && (
            <s className="text-deal-was text-sm">{formatProductPrice(original, first.currency)}</s>
          )}
          {shown.offerBadge && (
            <span className="text-deal-was ml-1.5 text-[13px] font-bold">{shown.offerBadge}</span>
          )}
        </span>
      </div>
      <AddToCartButton
        product={first}
        className="bg-primary text-surface h-[52px] w-full shrink-0 rounded-full text-[15px] font-bold"
      />
      {count > 1 && (
        <button
          type="button"
          onClick={onSeeAll}
          className="bg-fill h-12 w-full shrink-0 cursor-pointer rounded-full text-sm font-bold"
        >
          See all {count} pieces in this reel
        </button>
      )}
      <ul className="bg-panel flex shrink-0 flex-col gap-2 rounded-[18px] p-3.5 text-[13px]">
        <li>No account needed. Order as a guest.</li>
        <li>Cash on delivery or eSewa.</li>
        <li>NCM delivery across Nepal, track with your order number.</li>
      </ul>
    </>
  );
}

/** Every tagged piece, in a sheet over the video. */
function ShopSheet({ reel, onClose }: { reel: WatchReel; onClose: () => void }) {
  const { isInitialized, getTotalItemsCount } = useCart();
  const cartCount = isInitialized ? getTotalItemsCount() : 0;
  const liveOffers = usePlatformOffers();
  const count = reel.products.length;
  const store = reel.author.name ?? reel.products[0].store_name;

  return (
    <>
      <button
        type="button"
        aria-label="Close shop sheet"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/35"
      />
      <div
        role="dialog"
        aria-label="Shop this reel"
        data-own-scroll
        className="bg-surface text-primary absolute inset-x-0 bottom-0 flex max-h-[72%] flex-col rounded-t-3xl"
      >
        <span aria-hidden className="bg-line mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full" />
        <div className="flex items-center justify-between px-[18px] pt-2.5 pb-3">
          <span>
            <b className="text-[17px]">In this reel</b>
            <span className="text-muted block text-xs">
              {count} {count === 1 ? 'piece' : 'pieces'} from {store}
            </span>
          </span>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="bg-fill flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" strokeWidth={2.2} aria-hidden />
          </button>
        </div>
        <div className="hide-scrollbar flex flex-col gap-2.5 overflow-y-auto overscroll-contain px-[18px] pb-2">
          {reel.products.map((product) => {
            const shown = getDisplayPrice(product, product.availability_count > 0 ? liveOffers : null);
            const original = shown.wasPrice;
            return (
              <div key={product.id} className="bg-panel flex items-center gap-3 rounded-[18px] p-2">
                <Link
                  href={`/product/${product.id}`}
                  aria-label={`View ${product.title}`}
                  onClick={() => trackClarity(ClarityEvents.REEL_PRODUCT_TAPPED)}
                  className="bg-tint-rose relative block h-20 w-16 shrink-0 overflow-hidden rounded-xl"
                >
                  {product.cover_image && (
                    <FadeImage src={product.cover_image} alt="" className="object-cover" sizes="64px" />
                  )}
                </Link>
                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <Link
                    href={`/product/${product.id}`}
                    onClick={() => trackClarity(ClarityEvents.REEL_PRODUCT_TAPPED)}
                    className="truncate text-sm font-bold"
                  >
                    {product.title}
                  </Link>
                  <span className="text-muted truncate text-xs">{productMeta(product)}</span>
                  <span className="text-sm">
                    <b className={original ? 'text-deal' : ''}>
                      {formatProductPrice(shown.price, product.currency)}
                    </b>{' '}
                    {original && (
                      <s className="text-deal-was text-xs">{original.toLocaleString('en-IN')}</s>
                    )}
                  </span>
                </span>
                <AddToCartButton
                  product={product}
                  className="bg-primary text-surface h-10 shrink-0 rounded-full px-3.5 text-[13px] font-bold"
                />
              </div>
            );
          })}
        </div>
        <div className="border-border flex items-center gap-2 border-t px-[18px] pt-2.5 pb-4">
          <span className="text-muted flex-1 text-xs">
            Guest checkout · Cash on delivery or eSewa · NCM delivery
          </span>
          <Link
            href="/cart"
            className="bg-secondary text-primary flex h-11 shrink-0 items-center rounded-full px-[18px] text-sm font-bold"
          >
            View cart ({cartCount})
          </Link>
        </div>
      </div>
    </>
  );
}
