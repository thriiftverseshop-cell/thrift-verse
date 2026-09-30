'use client';

import { getCategories } from '@/actions';
import { AnalyticsEvents, trackEvent } from '@/lib/analytics/events';
import { PRODUCT_CATEGORIES } from '@/lib/constants/categories';
import type {
  CatalogueProduct,
  CatalogueStore,
} from '@/lib/seo/catalogue-types';
import {
  filterProductsByCategory,
  filterProductsBySearch,
  filterStoresBySearch,
  sortProducts,
  sortStores,
} from '@/utils/exploreHelpers';
import { Package, SlidersHorizontal, Sparkles, Store } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import ProductCard from '../ProductCard';
import StoreMinimalFooter, {
  PAGE_FOOTER_LAYOUT,
} from '../store/StoreMinimalFooter';
import StoreCard from '../StoreCard';
import type { ExploreTab, ShowcaseCategory } from './index';
import {
  // CategoryShowcase, // replaced by the DiscoverBanner + personalized flow
  DiscoverBanner,
  DiscoverModal,
  ExploreNavbar,
  // ExploreSellerCTA, // temporarily replaced by ThriftCoinsPromo at the page end
  ExploreTabs,
  HeroCarousel,
  MobileFilterModal,
  SearchBar,
  ThriftCoinsPromo,
} from './index';

const PAGE_SIZE = 12;

interface ExploreContentProps {
  initialProducts: CatalogueProduct[];
  initialStores: CatalogueStore[];
  /**
   * Server-rendered SEO slots. The marketplace is an image grid built entirely
   * in client state, so the crawlable prose - heading, intro copy, city and
   * category cross-links, FAQ - is composed on the server and passed in as
   * already-rendered nodes.
   */
  seoHeader?: React.ReactNode;
  seoFooter?: React.ReactNode;
  /** Seeds search from ?q= so the WebSite SearchAction target actually works. */
}

export default function ExploreContent({
  initialProducts,
  initialStores,
  seoHeader,
  seoFooter,
}: ExploreContentProps) {

  /**
   * Tab, search and category selection all live in the URL.
   *
   * They used to be plain component state, which meant opening a product and
   * coming back (the product page's BackButton is a router.back()) remounted
   * this component and silently dropped every filter the shopper had set. The
   * URL is the only thing that survives that round trip, so it holds the
   * filters and the state below is seeded from it on mount.
   *
   * The URL is written with the History API rather than router.push so that
   * toggling a category stays instant: '/' is a dynamic route, so a real
   * navigation would refetch the whole catalogue just to re-render a grid we
   * already filter on the client.
   */
  // These initialise to the UNFILTERED view and are reconciled with the URL
  // after hydration, in the effect below.
  //
  // They used to initialise from useSearchParams(). That reads the request, so
  // on a statically rendered route React bails this whole subtree out to
  // client-side rendering - the marketplace disappeared from the server HTML
  // entirely, which is the empty-document-in-Google's-index failure the root
  // route already had once before. Initialising to a request-independent value
  // keeps the full catalogue in the HTML and keeps the server and client
  // renders identical, so there is no hydration mismatch either.
  const [activeTab, setActiveTab] = useState<ExploreTab>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  // Bumped on popstate to remount SearchBar, which keeps the typed value in
  // its own state and would otherwise stay out of sync with the restored URL.
  const [urlRevision, setUrlRevision] = useState(0);

  const syncUrl = (
    next: {
      tab?: ExploreTab;
      query?: string;
      categories?: string[];
    },
    mode: 'push' | 'replace' = 'replace'
  ) => {
    const tab = next.tab ?? activeTab;
    const query = next.query ?? searchQuery;
    const categories = next.categories ?? selectedCategories;

    // Rewrite only the keys this component owns - campaign tags (utm_*, fbclid)
    // ride along on the landing URL and must survive a category toggle.
    const params = new URLSearchParams(window.location.search);
    params.delete('category');
    if (tab === 'products') params.delete('tab');
    else params.set('tab', tab);
    if (query.trim()) params.set('q', query);
    else params.delete('q');
    categories.forEach((category) => params.append('category', category));

    const search = params.toString();
    if (search === window.location.search.replace(/^\?/, '')) return;

    const url = `${window.location.pathname}${search ? `?${search}` : ''}`;
    // Filters replace the current entry (a debounced search would otherwise
    // bury the back button); a tab switch pushes, as router.push used to.
    if (mode === 'push') window.history.pushState(null, '', url);
    else window.history.replaceState(null, '', url);
  };

  const changeTab = (tab: ExploreTab) => {
    setActiveTab(tab);
    syncUrl({ tab }, 'push');
  };

  const changeCategories = (categories: string[]) => {
    setSelectedCategories(categories);
    syncUrl({ categories });
  };

  // Pull tab/query/category state back out of the URL.
  //
  // Runs on mount - which is what applies a shared ?q= link now that the
  // initial state no longer reads the request - and on back/forward within the
  // marketplace, which changes the URL without remounting.
  useEffect(() => {
    const syncFromUrl = ({ onMount = false } = {}) => {
      const params = new URLSearchParams(window.location.search);
      const tab = (params.get('tab') as ExploreTab) || 'products';
      const query = params.get('q') ?? '';
      const categories = params.getAll('category');

      // On mount, skip the update when the URL carries nothing: it would only
      // re-render into the state we already hold and remount the search box.
      if (
        onMount &&
        tab === 'products' &&
        query === '' &&
        categories.length === 0
      ) {
        return;
      }

      setActiveTab(tab);
      setSearchQuery(query);
      setSelectedCategories(categories);
      setUrlRevision((revision) => revision + 1);
    };

    syncFromUrl({ onMount: true });

    const onPopState = () => syncFromUrl();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Admin-managed categories (name + Supabase image/description), falling back
  // to the static list until loaded (or if the fetch fails) so the filter and
  // showcase are never empty.
  const [categories, setCategories] = useState<ShowcaseCategory[]>(
    PRODUCT_CATEGORIES.map((name) => ({ name }))
  );

  useEffect(() => {
    getCategories()
      .then((cats) => {
        if (cats.length > 0) {
          setCategories(
            cats.map((c) => ({
              name: c.name,
              image: c.image_url,
              tagline: c.description,
            }))
          );
        }
      })
      .catch(() => {
        /* keep fallback list */
      });
  }, []);

  const categoryNames = useMemo(
    () => categories.map((c) => c.name),
    [categories]
  );

  // GA4 `search`. SearchBar debounces its callback, so this fires on a settled
  // query rather than per keystroke. Knowing what shoppers search for and find
  // nothing for is the most direct signal of which categories to recruit into.
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    syncUrl({ query });
    if (query.trim().length > 2) {
      trackEvent(AnalyticsEvents.SEARCH, { search_term: query.trim() });
    }
  };

  // Mobile category filter sheet (categories live in the chip row on desktop).
  const [filterOpen, setFilterOpen] = useState(false);

  // On mobile, auto-hide the tabs while the shopper scrolls down through the
  // grid (so more products are visible) and reveal them on scroll up. Desktop
  // keeps them always visible via the `sm:` overrides.
  const [topControlsCollapsed, setTopControlsCollapsed] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const TOP_GUARD = 120; // always show near the top of the page
    const DELTA = 8; // ignore tiny scroll jitters
    const update = () => {
      const y = window.scrollY;
      if (y < TOP_GUARD) {
        setTopControlsCollapsed(false);
      } else {
        const diff = y - lastY;
        if (diff > DELTA) setTopControlsCollapsed(true);
        else if (diff < -DELTA) setTopControlsCollapsed(false);
      }
      lastY = y;
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const productSentinelRef = useRef<HTMLDivElement>(null);
  const storeSentinelRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const scrollToResults = () => {
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Personalized "find my match" flow (DiscoverBanner → DiscoverModal → /discover).
  const [discoverOpen, setDiscoverOpen] = useState(false);

  // Distinct, non-empty product conditions to offer in the discover quiz.
  const availableConditions = useMemo(
    () =>
      Array.from(
        new Set(
          initialProducts
            .map((p) => p.condition)
            .filter((c): c is string => Boolean(c))
        )
      ).sort(),
    [initialProducts]
  );

  const filteredProducts = useMemo(() => {
    let filtered = initialProducts;
    filtered = filterProductsBySearch(filtered, searchQuery);
    filtered = filterProductsByCategory(filtered, selectedCategories);
    filtered = sortProducts(filtered, 'newest');
    return filtered;
  }, [initialProducts, searchQuery, selectedCategories]);

  const filteredStores = useMemo(() => {
    let filtered = initialStores;
    filtered = filterStoresBySearch(filtered, searchQuery);
    filtered = sortStores(filtered, 'newest');
    return filtered;
  }, [initialStores, searchQuery]);

  const productFilterKey = `${searchQuery}|${selectedCategories.join(',')}`;
  const storeFilterKey = `${searchQuery}`;
  const [productScroll, setProductScroll] = useState({
    key: productFilterKey,
    count: PAGE_SIZE,
  });
  const [storeScroll, setStoreScroll] = useState({
    key: storeFilterKey,
    count: PAGE_SIZE,
  });
  const visibleProductCount =
    productScroll.key === productFilterKey ? productScroll.count : PAGE_SIZE;
  const visibleStoreCount =
    storeScroll.key === storeFilterKey ? storeScroll.count : PAGE_SIZE;

  useEffect(() => {
    const sentinel = productSentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setProductScroll((prev) => ({
            key: productFilterKey,
            count: Math.min(
              (prev.key === productFilterKey ? prev.count : PAGE_SIZE) +
                PAGE_SIZE,
              filteredProducts.length
            ),
          }));
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
    // visibleProductCount is a dep so the observer re-checks after each batch:
    // if the sentinel is still on screen (e.g. after a back-nav with restored
    // scroll, or a short list) it keeps loading instead of deadlocking on a
    // spinner - IntersectionObserver only fires on *changes*, not while it
    // stays continuously intersecting.
  }, [
    filteredProducts.length,
    activeTab,
    productFilterKey,
    visibleProductCount,
  ]);

  useEffect(() => {
    const sentinel = storeSentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setStoreScroll((prev) => ({
            key: storeFilterKey,
            count: Math.min(
              (prev.key === storeFilterKey ? prev.count : PAGE_SIZE) +
                PAGE_SIZE,
              filteredStores.length
            ),
          }));
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredStores.length, activeTab, storeFilterKey, visibleStoreCount]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategories([]);
    setUrlRevision((revision) => revision + 1);
    syncUrl({ query: '', categories: [] });
  };

  const hasActiveFilters =
    Boolean(searchQuery) || selectedCategories.length > 0;

  const displayedProducts = filteredProducts.slice(0, visibleProductCount);
  const displayedStores = filteredStores.slice(0, visibleStoreCount);

  // The hero + category showcase act as the products landing experience.
  // They collapse the moment a shopper searches or filters so results stay
  // front and center.
  const showLanding = activeTab === 'products' && !hasActiveFilters;

  return (
    <div className="bg-background min-h-screen">
      <ExploreNavbar />

      {seoHeader}

      {showLanding && (
        <>
          <HeroCarousel onShopNow={scrollToResults} />
          <DiscoverBanner onStart={() => setDiscoverOpen(true)} />
        </>
      )}

      <DiscoverModal
        key={discoverOpen ? 'discover-open' : 'discover-closed'}
        open={discoverOpen}
        onClose={() => setDiscoverOpen(false)}
        categories={categoryNames}
        conditions={availableConditions}
      />

      <MobileFilterModal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        categories={categoryNames}
        selected={selectedCategories}
        onSelectedChange={changeCategories}
        resultCount={filteredProducts.length}
      />

      {/* Sticky marketplace filter bar - defined as one cohesive toolbar with a
          hairline base edge so it reads as a single control surface. */}
      <div
        ref={resultsRef}
        className="bg-background/85 border-border/45 sticky top-14 z-40 scroll-mt-14 border-b shadow-[0_14px_28px_-24px_rgba(59,47,47,0.35)] backdrop-blur-xl sm:top-16 sm:scroll-mt-16"
      >
        <div className="mx-auto max-w-6xl px-4 py-2.5 sm:px-6 sm:py-4 lg:px-8">
          {/* Row 1: search (+ mobile filter button) + tabs */}
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex w-full items-center gap-2 sm:max-w-md sm:flex-1">
              <div className="min-w-0 flex-1">
                <SearchBar
                  // Remounted when the URL is restored (back/forward, reset)
                  // so the input reflects the query it was restored with.
                  key={urlRevision}
                  placeholder={
                    activeTab === 'products'
                      ? 'Search products, styles, or stores…'
                      : 'Search store names, handles…'
                  }
                  onSearch={handleSearch}
                  initialValue={searchQuery}
                />
              </div>
              {/* Mobile-only filter trigger - categories live in a sheet on
                  small screens; desktop shows the chip row below. */}
              {activeTab === 'products' && (
                <button
                  type="button"
                  onClick={() => setFilterOpen(true)}
                  aria-label="Filter by category"
                  className="border-border/70 bg-surface text-primary/70 hover:border-secondary/50 hover:text-primary relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors sm:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" strokeWidth={2.2} />
                  {selectedCategories.length > 0 && (
                    <span className="bg-primary text-surface absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-sans text-[10px] font-bold tabular-nums">
                      {selectedCategories.length}
                    </span>
                  )}
                </button>
              )}
            </div>
            <div className="w-full sm:w-auto">
              <ExploreTabs
                activeTab={activeTab}
                onTabChange={changeTab}
                productsCount={filteredProducts.length}
                storesCount={filteredStores.length}
              />
            </div>
          </div>

          {/* Row 2: category chips (products only) - "All" chip clears the
              selection and stands in for a separate clear/sort control. */}
          {activeTab === 'products' && (
            <div className="hide-scrollbar mt-3 hidden items-center gap-2 overflow-x-auto mask-[linear-gradient(to_right,black_calc(100%-28px),transparent)] pb-0.5 sm:flex sm:mask-none">
              <button
                onClick={() => changeCategories([])}
                className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold tracking-wide whitespace-nowrap transition-all duration-200 sm:text-[13px] ${
                  selectedCategories.length === 0
                    ? 'border-primary bg-primary text-surface shadow-sm'
                    : 'border-border/70 bg-surface text-primary/75 hover:border-secondary/50 hover:bg-secondary/10 hover:text-primary'
                }`}
              >
                All
              </button>
              {categoryNames.map((category, i) => {
                const isSelected = selectedCategories.includes(category);
                return (
                  <button
                    key={category}
                    onClick={() => {
                      if (isSelected) {
                        changeCategories(
                          selectedCategories.filter((c) => c !== category)
                        );
                      } else {
                        changeCategories([...selectedCategories, category]);
                      }
                    }}
                    style={{ animationDelay: `${i * 25}ms` }}
                    className={`animate-fade-up shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold tracking-wide whitespace-nowrap transition-all duration-200 sm:text-[13px] ${
                      isSelected
                        ? 'border-primary bg-primary text-surface shadow-sm'
                        : 'border-border/70 bg-surface text-primary/75 hover:border-secondary/50 hover:bg-secondary/10 hover:text-primary'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Grid */}
      <section className="mx-auto max-w-6xl px-4 pt-6 pb-10 sm:px-6 sm:pt-8 sm:pb-14 lg:px-8">
        {activeTab === 'products' ? (
          filteredProducts.length === 0 ? (
            <EmptyState
              icon={<Package className="h-8 w-8" strokeWidth={1.6} />}
              title="No products match your filters"
              description="Try clearing a filter, widening your search, or browsing a different category. There's more to find."
              onReset={hasActiveFilters ? resetFilters : undefined}
            />
          ) : (
            <>
              <div
                key={productFilterKey}
                className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4"
              >
                {displayedProducts.map((product, i) => (
                  <div
                    key={product.id}
                    className="animate-fade-up"
                    style={{ animationDelay: `${Math.min(i, 11) * 30}ms` }}
                  >
                    <ProductCard
                      product={product}
                      currency={product.store?.currency || 'USD'}
                    />
                  </div>
                ))}
              </div>
              <div ref={productSentinelRef} className="h-1" />
              {visibleProductCount < filteredProducts.length && (
                <div className="py-10 text-center">
                  <div className="border-border/80 border-t-primary inline-block h-6 w-6 animate-spin rounded-full border-2" />
                </div>
              )}
            </>
          )
        ) : filteredStores.length === 0 ? (
          <EmptyState
            icon={<Store className="h-8 w-8" strokeWidth={1.6} />}
            title="No stores match your search"
            description="Try a different name or handle. More makers are joining Thriftverse every week."
            onReset={hasActiveFilters ? resetFilters : undefined}
          />
        ) : (
          <>
            <div
              key={storeFilterKey}
              className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4"
            >
              {displayedStores.map((store, i) => (
                <div
                  key={store.id}
                  className="animate-fade-up"
                  style={{ animationDelay: `${Math.min(i, 11) * 30}ms` }}
                >
                  <StoreCard profile={store} />
                </div>
              ))}
            </div>
            <div ref={storeSentinelRef} className="h-1" />
            {visibleStoreCount < filteredStores.length && (
              <div className="py-10 text-center">
                <div className="border-border/80 border-t-primary inline-block h-6 w-6 animate-spin rounded-full border-2" />
              </div>
            )}
          </>
        )}
      </section>

      <SectionOrnament />

      {seoFooter}

      {/* Seller CTA temporarily replaced by the Thrift Coins promo - re-enable when ready.
      <ExploreSellerCTA /> */}
      <ThriftCoinsPromo />
      <StoreMinimalFooter className={PAGE_FOOTER_LAYOUT} />
    </div>
  );
}

function SectionOrnament() {
  return (
    <div
      aria-hidden
      className="mx-auto flex max-w-6xl items-center justify-center gap-3 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
    >
      <span className="via-secondary/50 h-px w-16 bg-linear-to-r from-transparent to-transparent sm:w-28" />
      <span className="flex items-center gap-1.5">
        <span className="bg-secondary/30 h-1 w-1 rounded-full" />
        <span className="bg-secondary h-1.5 w-1.5 rounded-full" />
        <span className="bg-secondary/30 h-1 w-1 rounded-full" />
      </span>
      <span className="via-secondary/50 h-px w-16 bg-linear-to-r from-transparent to-transparent sm:w-28" />
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  onReset?: () => void;
}

function EmptyState({ icon, title, description, onReset }: EmptyStateProps) {
  return (
    <div className="border-border/60 bg-surface animate-fade-up mx-auto flex max-w-xl flex-col items-center rounded-3xl border border-dashed px-6 py-14 text-center sm:px-10 sm:py-20">
      <span className="border-secondary/40 bg-secondary/10 text-secondary animate-soft-pulse mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full border sm:mb-6 sm:h-16 sm:w-16">
        {icon}
      </span>
      <p className="text-primary/60 mb-1.5 font-sans text-[10px] font-semibold tracking-[0.22em] uppercase sm:text-[11px]">
        Nothing here yet
      </p>
      <h3 className="font-heading text-primary mb-2 text-xl font-bold tracking-tight sm:text-2xl">
        {title}
      </h3>
      <p className="text-primary/70 mb-6 max-w-sm font-sans text-sm leading-relaxed sm:mb-7 sm:text-base">
        {description}
      </p>
      {onReset && (
        <button
          onClick={onReset}
          className="group bg-primary text-surface hover:bg-primary/90 relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-full px-5 py-2.5 font-sans text-sm font-semibold tracking-wide shadow-sm transition-colors duration-200"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full"
            style={{
              transition: 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <span className="absolute inset-y-0 left-0 w-1/3 bg-white/20 blur-md" />
          </span>
          <Sparkles className="relative h-3.5 w-3.5" strokeWidth={2.4} />
          <span className="relative">Reset filters</span>
        </button>
      )}
    </div>
  );
}
