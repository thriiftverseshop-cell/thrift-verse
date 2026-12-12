'use client';

import TrackOnView from '@/_components/analytics/TrackOnView';
import FadeImage from '@/_components/common/FadeImage';
import VerifiedBadge from '@/_components/common/VerifiedBadge';
import { CATEGORY_ICONS } from '@/lib/category-icons';
import { copyLink, shareProduct } from '@/_components/product/share';
import { useCart } from '@/contexts/CartContext';
import { useFreeDeliveryCampaign } from '@/hooks/useFreeDeliveryCampaign';
import { usePlatformOffers } from '@/hooks/usePlatformOffers';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { pinTint } from '@/lib/card-layout';
import { freeDeliveryBadge } from '@/lib/free-delivery';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { SITE_URL } from '@/lib/seo/site';
import { filterProductsBySearch, sortProducts } from '@/utils/exploreHelpers';
import { formatAmount, getDisplayPrice } from '@/utils/formatPrice';
import { formatStoreUrl, getStoreInitials, getUniqueCategories } from '@/utils/storeHelpers';
import {
  Check,
  Crown,
  LayoutGrid,
  ChevronDown,
  ChevronRight,
  Link2,
  Lock,
  Mail,
  MapPin,
  Search,
  Share,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import StoreCartPanel from './StoreCartPanel';

/** Just what the page draws: profiles also holds seller PII. */
export interface StoreSiteStore {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  isVerified: boolean;
  isFounder: boolean;
  location: string | null;
  since: string;
  currency: string;
}

type SortOption = 'newest' | 'price-low' | 'price-high';

const WIDTH = 'mx-auto w-full max-w-[1240px] px-3 lg:px-6';

function Avatar({ store, className }: { store: StoreSiteStore; className: string }) {
  return (
    <span className={`bg-tint-peach relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ${className}`}>
      {getStoreInitials(store.name)}
      {store.avatar && (
        <FadeImage src={store.avatar} alt="" loading="eager" className="bg-tint-peach object-cover" sizes="120px" />
      )}
    </span>
  );
}

/**
 * A store's own site at <store>.thriftverse.shop: its name up top rather than the
 * marketplace's, and a cart that opens over the page. Only "/" is served on a
 * subdomain, so anything that means the marketplace links to it absolutely; a
 * relative "/" here would just reload this store.
 */
export default function StoreSite({
  store,
  products,
  itemCount,
}: {
  store: StoreSiteStore;
  products: CatalogueProduct[];
  itemCount: number;
}) {
  const { addItem, getItemQuantity, getStoreItemsCount, isInitialized } = useCart();
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<SortOption>('newest');
  const [cartOpen, setCartOpen] = useState(false);
  const [justAdded, setJustAdded] = useState<string | null>(null);

  const closeCart = useCallback(() => setCartOpen(false), []);
  const openCart = () => {
    setJustAdded(null);
    setCartOpen(true);
  };

  const cartCount = isInitialized ? getStoreItemsCount(store.id) : 0;
  const categories = useMemo(() => getUniqueCategories(products), [products]);
  const matching = useMemo(() => filterProductsBySearch(products, query), [products, query]);
  const shown = useMemo(
    () =>
      sortProducts(
        category ? matching.filter((p) => p.category === category) : matching,
        sort
      ),
    [matching, category, sort]
  );

  const add = (product: CatalogueProduct) => {
    if (getItemQuantity(store.id, product.id) === 0) {
      addItem(store.id, store.name, store.currency, {
        productId: product.id,
        productName: product.title,
        price: product.price,
        quantity: 1,
        coverImage: product.cover_image || undefined,
        availabilityCount: product.availability_count,
      });
      setJustAdded(product.title);
    } else {
      setJustAdded(null);
    }
    setCartOpen(true);
  };

  const storeUrl = formatStoreUrl(store.username);
  const host = formatStoreUrl(store.username, { withProtocol: false });

  const searchField = (
    <label className="bg-fill text-muted flex h-[46px] min-w-0 items-center gap-2.5 rounded-full px-[18px]">
      <Search className="h-[17px] w-[17px] shrink-0" strokeWidth={2.2} aria-hidden />
      <span className="sr-only">Search this store</span>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={`Search ${store.name}`}
        enterKeyHint="search"
        autoComplete="off"
        className="text-primary min-w-0 flex-1 bg-transparent text-base outline-none lg:text-[15px]"
      />
    </label>
  );

  return (
    <div className="bg-background text-primary min-h-screen">
      <div className="bg-panel text-muted hidden text-[13px] lg:block">
        <div className={`${WIDTH} flex flex-wrap justify-between gap-x-4 gap-y-1.5 py-2`}>
          <span>
            An independent store on{' '}
            <a href={SITE_URL} className="text-primary font-bold">
              thriftverse
            </a>{' '}
            · order as a guest, pay on delivery
          </span>
          <Link prefetch={false} href="/track-order" className="text-primary font-semibold">
            Track an order
          </Link>
        </div>
      </div>

      <header className="bg-surface border-border sticky top-0 z-50 border-b">
        <div className={`${WIDTH} flex items-center gap-2.5 py-2.5 lg:gap-5 lg:py-3`}>
          <span className="flex min-w-0 flex-1 items-center gap-2.5 lg:flex-none">
            <Avatar store={store} className="h-9 w-9 text-xs lg:h-10 lg:w-10" />
            <span className="min-w-0">
              <b className="flex items-center gap-1 text-[15px] tracking-[-0.02em] lg:text-[17px]">
                <span className="truncate">{store.name}</span>
                {store.isVerified && <VerifiedBadge className="h-4 w-4" />}
              </b>
              <span className="text-muted block truncate text-[11px] lg:hidden">on thriftverse</span>
              <span className="text-muted hidden truncate text-xs lg:block">@{store.username}</span>
            </span>
          </span>

          <div className="mx-auto hidden min-w-0 flex-[1_1_320px] lg:block lg:max-w-[520px]">{searchField}</div>

          <button
            type="button"
            aria-label="Search this store"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
            className="bg-fill flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full lg:hidden"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden />
          </button>

          <button
            type="button"
            onClick={openCart}
            aria-label={cartCount > 0 ? `Open cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : 'Open cart'}
            className="bg-primary text-surface relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-bold lg:h-[46px] lg:w-auto lg:px-[18px]"
          >
            <ShoppingBag className="h-[19px] w-[19px]" strokeWidth={2} aria-hidden />
            <span className="hidden lg:inline">Cart</span>
            {cartCount > 0 && (
              <span
                aria-hidden
                className="bg-secondary text-primary absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-extrabold lg:static lg:h-5 lg:min-w-5 lg:text-xs"
              >
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </button>
        </div>
        {searchOpen && <div className="px-3 pb-2.5 lg:hidden">{searchField}</div>}
      </header>

      <section aria-label="About this store" className={`${WIDTH} pt-3 lg:pt-6`}>
        <div className="bg-tint-peach flex flex-col items-center gap-1.5 rounded-[26px] px-[18px] py-[22px] text-center lg:flex-row lg:gap-7 lg:rounded-[32px] lg:px-10 lg:py-9 lg:text-left">
          <Avatar
            store={store}
            className="border-surface bg-surface h-[84px] w-[84px] border-4 text-xl lg:h-[120px] lg:w-[120px] lg:border-[5px] lg:text-3xl"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 lg:gap-2">
            <h1 className="mt-1 flex flex-wrap items-center justify-center gap-2 text-[28px] leading-none font-extrabold tracking-[-0.035em] lg:mt-0 lg:justify-start lg:text-[44px]">
              <span className="break-words">{store.name}</span>
              {store.isVerified && <VerifiedBadge className="h-6 w-6 lg:h-8 lg:w-8" />}
            </h1>
            <span className="text-[13px] font-semibold lg:text-[15px]">@{store.username}</span>
            {store.bio && (
              <p className="line-clamp-2 text-[13px] leading-normal lg:text-[15px]">{store.bio}</p>
            )}
            <span className="text-xs lg:hidden">
              {[store.location, `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`, store.since && `Since ${store.since}`]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <div className="mt-1.5 hidden flex-wrap gap-2 lg:flex">
              {store.location && (
                <span className="bg-surface inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                  {store.location}
                </span>
              )}
              <span className="bg-surface inline-flex h-8 items-center rounded-full px-3 text-[13px] font-semibold">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
              {store.since && (
                <span className="bg-surface inline-flex h-8 items-center rounded-full px-3 text-[13px] font-semibold">
                  Since {store.since}
                </span>
              )}
              {store.isVerified && (
                <span className="bg-surface inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold">
                  <VerifiedBadge className="h-4 w-4" />
                  Verified seller
                </span>
              )}
              {store.isFounder && (
                <span className="bg-surface inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold">
                  <Crown className="text-secondary h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
                  Founder
                </span>
              )}
            </div>
          </div>
          <div className="mt-2 flex shrink-0 gap-2 lg:mt-0 lg:flex-col">
            <button
              type="button"
              onClick={() => copyLink(storeUrl, 'store')}
              className="bg-surface inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 text-[13px] font-bold lg:h-[46px] lg:px-5 lg:text-sm"
            >
              <Link2 className="hidden h-[17px] w-[17px] lg:block" strokeWidth={2} aria-hidden />
              <span className="lg:hidden">Copy link</span>
              <span className="hidden lg:inline">Copy store link</span>
            </button>
            <button
              type="button"
              onClick={() => shareProduct(storeUrl, store.name, 'store')}
              className="bg-primary text-surface inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 text-[13px] font-bold lg:h-[46px] lg:px-5 lg:text-sm"
            >
              <Share className="hidden h-[17px] w-[17px] lg:block" strokeWidth={2} aria-hidden />
              Share
            </button>
          </div>
        </div>
      </section>

      <section aria-label="The collection" className={`${WIDTH} pt-1 lg:pt-10`}>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-4 lg:mb-5">
          <div className="hidden lg:block">
            <span className="text-muted text-xs font-bold tracking-[0.08em] uppercase">The collection</span>
            <h2 className="mt-1 text-[30px] font-extrabold tracking-[-0.03em]">
              Curated finds{' '}
              <span className="text-muted text-base font-medium tracking-normal">
                {shown.length} {shown.length === 1 ? 'piece' : 'pieces'}
              </span>
            </h2>
          </div>
          <div className="hide-scrollbar -mx-3 flex w-[calc(100%+24px)] items-center gap-1.5 overflow-x-auto px-3 pt-1 lg:mx-0 lg:w-auto lg:flex-wrap lg:overflow-visible lg:px-0 lg:pt-0">
            <div role="group" aria-label="Category" className="contents">
              <CategoryChip
                label="All"
                count={matching.length}
                icon={LayoutGrid}
                on={!category}
                onClick={() => setCategory(null)}
              />
              {categories.map((name) => (
                <CategoryChip
                  key={name}
                  label={name}
                  count={matching.filter((p) => p.category === name).length}
                  icon={CATEGORY_ICONS[name] ?? Tag}
                  on={category === name}
                  onClick={() => {
                    if (category !== name) trackClarity(ClarityEvents.CATEGORY_SELECTED);
                    setCategory(name);
                  }}
                />
              ))}
            </div>
            <label className="text-muted ml-1.5 hidden items-center gap-1.5 text-[13px] lg:flex">
              Sort
              <span className="relative flex items-center">
                {/* field-sizing-content: the pill hugs the chosen label, so the
                    chevron sits next to it instead of the longest option. */}
                <select
                  value={sort}
                  onChange={(e) => {
                    trackClarity(ClarityEvents.FILTER_APPLIED);
                    setSort(e.target.value as SortOption);
                  }}
                  className="bg-fill text-primary h-10 cursor-pointer appearance-none rounded-full pr-9 pl-4 text-[13px] font-semibold outline-none [field-sizing:content]"
                >
                  <option value="newest">Newest</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 h-4 w-4"
                  strokeWidth={2.4}
                  aria-hidden
                />
              </span>
            </label>
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="bg-panel rounded-[28px] px-6 py-14 text-center">
            {/* Once while it stays on screen: the search filters as you type. */}
            <TrackOnView event={ClarityEvents.EMPTY_STATE_SEEN} />
            {query.trim() && <TrackOnView event={ClarityEvents.SEARCH_NO_RESULTS} />}
            <b className="text-lg">{products.length === 0 ? 'No pieces here yet' : 'Nothing matches that'}</b>
            <p className="text-muted mt-2 text-sm">
              {products.length === 0
                ? 'This store is adding new finds. Check back soon.'
                : 'Try another word or category.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-2.5 gap-y-[18px] lg:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] lg:gap-x-5 lg:gap-y-8">
            {shown.map((product) => (
              <StoreProductCard
                key={product.id}
                product={product}
                currency={store.currency}
                inCart={isInitialized && getItemQuantity(store.id, product.id) > 0}
                onAdd={() => add(product)}
              />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Why order here" className={`${WIDTH} pt-6 lg:pt-14`}>
        <div className="bg-tint-sage rounded-[20px] px-4 py-3.5 text-[13px] leading-normal lg:hidden">
          <b>Thriftverse Guarantee:</b> refund if a piece isn’t as described. eSewa or cash on
          delivery, NCM delivery nationwide.
        </div>
        <div className="hidden grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3 lg:grid">
          <TrustCard icon={Lock} title="Secure checkout" text="eSewa or cash on delivery" />
          <TrustCard
            icon={Truck}
            title="Nationwide delivery"
            text={store.location ? `Ships from ${store.location} with NCM` : 'Ships with NCM'}
          />
          <TrustCard icon={Mail} title="Order updates" text="Email confirmation and tracking" />
          <TrustCard icon={ShieldCheck} title="Thriftverse Guarantee" text="Refund if not as described" tinted />
        </div>
      </section>

      <section className={`${WIDTH} pt-2 lg:pt-6 lg:pb-12`}>
        <a
          href={`${SITE_URL}/shop?tab=stores`}
          className="bg-tint-lilac flex items-center justify-between gap-3 rounded-[20px] p-4 lg:hidden"
        >
          <span>
            <b className="block">Discover more stores</b>
            <span className="text-xs">Independent sellers across Nepal</span>
          </span>
          <ChevronRight aria-hidden className="h-5 w-5" strokeWidth={2.4} />
        </a>
        <div className="bg-tint-lilac hidden flex-wrap items-center justify-between gap-5 rounded-[32px] px-10 py-9 lg:flex">
          <div className="min-w-0 flex-[1_1_420px]">
            <span className="text-xs font-bold tracking-[0.08em] uppercase">Keep browsing</span>
            <h2 className="mt-1.5 mb-1.5 text-[28px] font-extrabold tracking-[-0.03em]">
              Discover more Thriftverse stores
            </h2>
            <p className="text-[15px] leading-[1.55]">
              Every store is independently curated, with real photos and nationwide delivery.
            </p>
          </div>
          <a
            href={`${SITE_URL}/shop?tab=stores`}
            className="bg-primary text-surface inline-flex h-[50px] items-center rounded-full px-6 font-bold"
          >
            Explore stores
          </a>
        </div>
      </section>

      <footer className="lg:border-border lg:border-t">
        <div className={`${WIDTH} text-muted flex flex-wrap items-center justify-center gap-3 pt-5 pb-8 text-center text-[11px] lg:justify-between lg:text-left lg:text-[13px]`}>
          <span>
            <span className="hidden lg:inline">{store.name} · </span>
            {host} · powered by{' '}
            <a href={SITE_URL} className="text-primary font-extrabold">
              thriftverse
            </a>
          </span>
          <span className="flex flex-wrap justify-center gap-4">
            <a href={`${SITE_URL}/return-refund-policy`}>Returns</a>
            <Link prefetch={false} href="/track-order">Track order</Link>
            <a href={`${SITE_URL}/help`}>Help</a>
            <a href={`${SITE_URL}/privacy`}>Privacy</a>
          </span>
        </div>
      </footer>

      {cartOpen && (
        <StoreCartPanel store={store} products={products} justAdded={justAdded} onClose={closeCart} />
      )}
    </div>
  );
}

function CategoryChip({
  label,
  count,
  icon: Icon,
  on,
  onClick,
}: {
  label: string;
  count: number;
  icon: LucideIcon;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold lg:h-11 lg:pr-4 lg:pl-2 lg:text-sm ${
        on ? 'bg-primary text-surface' : 'bg-fill text-primary'
      }`}
    >
      <span
        className={`hidden h-[30px] w-[30px] items-center justify-center rounded-full lg:flex ${
          on ? 'bg-surface/16' : 'bg-surface'
        }`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.9} aria-hidden />
      </span>
      {label} <span className="font-medium opacity-70">{count}</span>
    </button>
  );
}

function StoreProductCard({
  product,
  currency,
  inCart,
  onAdd,
}: {
  product: CatalogueProduct;
  currency: string;
  inCart: boolean;
  onAdd: () => void;
}) {
  const { campaign } = useFreeDeliveryCampaign();
  const soldOut = product.availability_count <= 0;
  // Same price and saving as ProductCard: a live Thriftverse offer wins over
  // the seller's deal; a sold item shows no offer.
  const liveOffers = usePlatformOffers();
  const shownPrice = getDisplayPrice(product, soldOut ? null : liveOffers);
  const original = shownPrice.wasPrice;
  const off = shownPrice.percentOff;
  // "Rs 200" for a fixed offer; percent offers and deals show the percent.
  const offText =
    shownPrice.offerBadge && !shownPrice.offerBadge.endsWith('% off')
      ? shownPrice.offerBadge.replace(/ off$/, '')
      : `${off}%`;
  const freeDelivery = !soldOut && freeDeliveryBadge(campaign, product.price)?.qualifies === true;
  const href = `/product/${product.id}`;

  return (
    <article className="flex flex-col gap-1.5 lg:gap-2.5">
      <div className={`${pinTint(product.id)} relative aspect-[4/5] overflow-hidden rounded-2xl lg:rounded-[20px]`}>
        <Link prefetch={false} href={href} aria-label={product.title} className="group absolute inset-0">
          {product.cover_image && (
            <FadeImage
              src={product.cover_image}
              // The link's aria-label names it for screen readers; the alt is for Google Images.
              alt={product.title}
              className="object-cover group-hover:opacity-90"
              sizes="(max-width: 1024px) 50vw, 300px"
            />
          )}
        </Link>
        <span className="pointer-events-none absolute top-2 left-2 flex flex-col items-start gap-1 lg:top-3 lg:left-3">
          {off > 0 && (
            <span className="bg-surface text-deal rounded-full px-2 py-[3px] text-[11px] font-extrabold lg:px-2.5 lg:py-[5px] lg:text-xs">
              −{offText}
            </span>
          )}
          {freeDelivery && (
            <span className="bg-surface rounded-full px-2 py-[3px] text-[11px] font-bold lg:px-2.5 lg:py-[5px] lg:text-xs">
              Free delivery
            </span>
          )}
        </span>
        {soldOut ? (
          <span className="bg-primary text-surface absolute right-2 bottom-2 rounded-full px-3 py-2 text-xs font-extrabold lg:right-3 lg:bottom-3 lg:text-sm">
            Sold
          </span>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            aria-label={inCart ? `${product.title} is in your cart` : `Add ${product.title} to cart`}
            className={`text-primary absolute right-2 bottom-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full lg:right-3 lg:bottom-3 lg:h-11 lg:w-11 ${
              inCart ? 'bg-tint-sage' : 'bg-surface'
            }`}
          >
            {inCart ? (
              <Check className="h-4 w-4 lg:h-5 lg:w-5" strokeWidth={2.6} aria-hidden />
            ) : (
              <ShoppingBag className="h-4 w-4 lg:h-5 lg:w-5" strokeWidth={2.2} aria-hidden />
            )}
          </button>
        )}
      </div>
      <div className="flex flex-col gap-[3px] lg:px-1">
        <Link prefetch={false} href={href} className="line-clamp-2 text-[13px] leading-[1.3] font-semibold lg:text-[15px] lg:leading-[1.35]">
          {product.title}
        </Link>
        <span className="text-[13px] lg:text-[15px]">
          <b className="text-deal">{formatAmount(shownPrice.price, currency)}</b>{' '}
          {original && (
            <s className="text-deal-was ml-0.5 text-[11px] lg:ml-1 lg:text-[13px]">
              {formatAmount(original, currency)}
            </s>
          )}
        </span>
        <span className="text-muted hidden text-xs lg:block">
          {product.category} ·{' '}
          {product.availability_count === 1 ? 'one of one' : `${product.availability_count} available`}
        </span>
      </div>
    </article>
  );
}

function TrustCard({
  icon: Icon,
  title,
  text,
  tinted = false,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  tinted?: boolean;
}) {
  return (
    <div className={`flex items-center gap-3.5 rounded-3xl p-5 ${tinted ? 'bg-tint-sage' : 'bg-panel'}`}>
      <span aria-hidden className="bg-surface flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
        <Icon className="h-5 w-5" strokeWidth={1.9} />
      </span>
      <span>
        <b className="block text-[15px]">{title}</b>
        <span className={`text-[13px] ${tinted ? '' : 'text-muted'}`}>{text}</span>
      </span>
    </div>
  );
}
