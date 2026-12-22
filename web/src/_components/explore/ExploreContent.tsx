'use client';

import type { HomeReel } from '@/actions/reels';
import TrackOnView from '@/_components/analytics/TrackOnView';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { fetchHomeReels } from '@/lib/home-reels';
import { fetchPosters, type Poster } from '@/lib/posters';
import { loadCached, peekCached } from '@/lib/session-cache';
import { PRODUCT_CATEGORIES } from '@/lib/constants/categories';
import {
  EXPLORE_URL_EVENT,
  readBrandUrl,
  readDepartmentUrl,
  readExploreUrl,
  readFilterUrl,
  writeBrandUrl,
  writeDepartmentUrl,
  writeExploreUrl,
  writeFilterUrl,
} from '@/lib/explore-url';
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
import { Package, Search, Sparkles, Store, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { pinHeight, STORE_GRID } from '@/lib/card-layout';
import AppNav from '../common/AppNav';
import Masonry, { type MasonryItem } from '../common/Masonry';
import ProductCard from '../ProductCard';
import { skeletonItems } from '../ProductCardSkeleton';
import Footer from '../landing/Footer';
import StoreCard, { StoreCardSkeleton } from '../StoreCard';
import FeedPromoCard, { FEED_PROMO_HEIGHT, FEED_PROMOS } from './FeedPromoCard';
import StoreFilterBar from './StoreFilterBar';
import StoresHeroArt from './StoresHeroArt';
import PosterTile, { POSTER_TILE_HEIGHT } from './feed/PosterTile';
import {
  GUEST_CARD_HEIGHT,
  GuestCard,
  TRUST_CARD_HEIGHT,
  TrustCard,
} from './feed/FeedInfoCards';
import FeedStoreCard, { FEED_STORE_CARD_HEIGHT } from './feed/FeedStoreCard';
import ReelCard, { REEL_CARD_HEIGHT } from './feed/ReelCard';
import { scatter, useFeedSeed } from './feed/scatter';
import type { ExploreTab, ShowcaseCategory } from './index';
import {
  // CategoryShowcase, // replaced by the personalized flow (FeedPromoCard)
  DiscoverModal,
  ExploreNavbar,
  // ExploreSellerCTA, // replaced by SellBanner at the page end
  ExploreTabs,
} from './index';
import SearchFilters, {
  NO_FILTERS,
  applyFilters,
  filtersApplied,
  type ProductFilters,
} from './SearchFilters';
import CategoryChips from './CategoryChips';
import SubcategoryPills from './SubcategoryPills';
import {
  chipSubcategories,
  countBySubcategory,
  inSubcategory,
  type ProductSubcategoryMap,
  type SubcategoryLike,
} from '@/lib/subcategories';
import {
  SHOP_DEPARTMENTS,
  inDepartment,
  parseShopDepartment,
  type ProductDepartmentMap,
  type ShopDepartment,
} from '@/lib/departments';
import {
  brandBySlug,
  chipBrands,
  countByBrand,
  inBrand,
  splitTopBrands,
  type BrandLike,
} from '@/lib/brands';
import LookingForCard from '@/_components/looking-for/LookingForCard';
import RequestModal from './RequestModal';
import SellBanner from './SellBanner';

const PAGE_SIZE = 12;
// For useSyncExternalStore values that never change after load.
const noSubscribe = () => () => {};
const ALL_PIECES = 'All pieces';

/** A store's district, from its onboarding answers; the only part shown. */
function districtOf(store: CatalogueStore) {
  const district = (store.seller_data as { district?: unknown } | null | undefined)?.district;
  return typeof district === 'string' && district ? district : null;
}

const REELS_CACHE_KEY = 'home-reels';
const POSTERS_CACHE_KEY = 'posters-web_feed';

// How many products and stores the feed had shown, kept across remounts for
// the visit. Empty on the first page load, so hydration starts at one page.
interface ScrollDepth {
  key: string;
  count: number;
}
const feedMemory: { products?: ScrollDepth; stores?: ScrollDepth } = {};

interface ExploreContentProps {
  initialProducts: CatalogueProduct[];
  initialStores: CatalogueStore[];
  /** Admin-managed categories, rendered on the server and cached there. */
  initialCategories?: ShowcaseCategory[];
  /**
   * Server-rendered SEO slots. The marketplace is an image grid built entirely
   * in client state, so the crawlable prose - heading, intro copy, city and
   * category cross-links, FAQ - is composed on the server and passed in as
   * already-rendered nodes.
   */
  seoHeader?: React.ReactNode;
  seoFooter?: React.ReactNode;
  /** Seeds search from ?q= so the WebSite SearchAction target actually works. */
  /** Active sub-categories (app migration 071) by category name, in order. */
  subcategoriesByCategory?: Record<string, SubcategoryLike[]>;
  /** Which sub-category each live product is in. */
  productSubcategories?: ProductSubcategoryMap;
  /** Who each live product is for (app migration 081). */
  productDepartments?: ProductDepartmentMap;
  /** Approved brands (app migration 075), for the ?brand= pills. */
  brands?: BrandLike[];
}

export default function ExploreContent({
  initialProducts,
  initialStores,
  initialCategories,
  seoHeader,
  seoFooter,
  subcategoriesByCategory,
  productSubcategories,
  productDepartments,
  brands,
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
   * The URL is written with the History API (see lib/explore-url) so that
   * toggling a category stays instant. Search and the Shop/Stores switch live
   * in the site header, which writes the same params and fires
   * EXPLORE_URL_EVENT for this component to re-read them.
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
  // Sub-category pills show under ONE picked category, and only for the
  // sub-categories that have stock. A pick from another category stops
  // counting by itself. Not kept in the URL.
  const [subcategoryPick, setSubcategoryPick] = useState<string | null>(null);
  const subcategoryMap = useMemo(() => productSubcategories ?? {}, [productSubcategories]);
  const subcategoryStock = useMemo(
    () => countBySubcategory(initialProducts, subcategoryMap),
    [initialProducts, subcategoryMap]
  );
  const subcategoryOptions =
    selectedCategories.length === 1
      ? chipSubcategories(subcategoriesByCategory?.[selectedCategories[0]] ?? [], subcategoryStock, null)
      : [];
  const activeSubcategory = subcategoryOptions.some((sub) => sub.id === subcategoryPick)
    ? subcategoryPick
    : null;
  // The brand pick (app migration 075) is ?brand=<slug>, so the product
  // page's brand link opens the feed already narrowed. A slug that isn't an
  // approved brand narrows nothing.
  const [brandPick, setBrandPick] = useState<string | null>(null);
  // Women / Men / Kids (app migration 081) is ?dept=, like the brand. The
  // pills only show once some live listing says who it's for.
  const [departmentPick, setDepartmentPick] = useState<ShopDepartment | null>(null);
  const departmentMap = useMemo(() => productDepartments ?? {}, [productDepartments]);
  const showDepartmentPills = Object.keys(departmentMap).length > 0;
  const activeDepartment = showDepartmentPills ? departmentPick : null;
  const changeDepartment = (department: ShopDepartment | null) => {
    setDepartmentPick(department);
    writeDepartmentUrl(department);
  };
  const brandList = useMemo(() => brands ?? [], [brands]);
  const activeBrand = brandBySlug(brandList, brandPick);
  const changeBrand = (slug: string | null) => {
    setBrandPick(slug);
    writeBrandUrl(slug);
  };

  const syncUrl = (
    next: {
      tab?: ExploreTab;
      query?: string;
      categories?: string[];
    },
    mode: 'push' | 'replace' = 'replace'
  ) => {
    writeExploreUrl(
      {
        tab: next.tab ?? activeTab,
        query: next.query ?? searchQuery,
        categories: next.categories ?? selectedCategories,
      },
      mode
    );
  };

  const changeTab = (tab: ExploreTab) => {
    setActiveTab(tab);
    syncUrl({ tab }, 'push');
  };

  const changeCategories = (categories: string[]) => {
    if (categories.some((category) => !selectedCategories.includes(category))) {
      trackClarity(ClarityEvents.CATEGORY_SELECTED);
    }
    setSelectedCategories(categories);
    // Sizes belong to a category: a shoe size means nothing under Books.
    setFilters((current) => ({ ...current, size: [] }));
    syncUrl({ categories });
  };

  // Pull tab/query/category state back out of the URL.
  //
  // Runs on mount - which is what applies a shared ?q= link now that the
  // initial state no longer reads the request - on back/forward within the
  // marketplace, and when the header rewrites the URL; neither remounts this.
  useEffect(() => {
    const syncFromUrl = ({ onMount = false } = {}) => {
      const { tab, query, categories } = readExploreUrl();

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
    };
    const syncBrandFromUrl = () => {
      setBrandPick(readBrandUrl());
      setDepartmentPick(parseShopDepartment(readDepartmentUrl()));
    };

    syncFromUrl({ onMount: true });
    syncBrandFromUrl();

    const onUrlChange = () => {
      syncFromUrl();
      syncBrandFromUrl();
    };
    window.addEventListener('popstate', onUrlChange);
    window.addEventListener(EXPLORE_URL_EVENT, onUrlChange);
    return () => {
      window.removeEventListener('popstate', onUrlChange);
      window.removeEventListener(EXPLORE_URL_EVENT, onUrlChange);
    };
  }, []);

  // Admin-managed categories (name + Supabase image/description), falling back
  // to the static list until loaded (or if the fetch fails) so the filter and
  // showcase are never empty.
  const categories = useMemo<ShowcaseCategory[]>(
    () =>
      initialCategories && initialCategories.length > 0
        ? initialCategories
        : PRODUCT_CATEGORIES.map((name) => ({ name })),
    [initialCategories]
  );

  // Reels for the "Watch & shop" tiles. Fetched here rather than with the
  // catalogue, which is cached for a day. Kept for the visit, so coming back
  // to the feed does not refetch them and slot them in late.
  const [reels, setReels] = useState<HomeReel[]>(
    () => peekCached<HomeReel[]>(REELS_CACHE_KEY) ?? []
  );

  useEffect(() => {
    loadCached(REELS_CACHE_KEY, fetchHomeReels)
      .then(setReels)
      .catch(() => {
        /* the feed simply has no reels */
      });
  }, []);

  // The admin's web_feed posters (migration 070), fetched the same way.
  const [posters, setPosters] = useState<Poster[]>(
    () => peekCached<Poster[]>(POSTERS_CACHE_KEY) ?? []
  );

  useEffect(() => {
    loadCached(POSTERS_CACHE_KEY, () => fetchPosters('web_feed'))
      .then(setPosters)
      .catch(() => {
        /* the feed simply has no posters */
      });
  }, []);

  const categoryNames = useMemo(
    () => categories.map((c) => c.name),
    [categories]
  );

  // Once the filter bar reaches the header, the header slides away and the
  // bar takes the top of the screen (on products, with its own search).
  const toolbarAnchorRef = useRef<HTMLDivElement>(null);
  const [pastToolbar, setPastToolbar] = useState(false);
  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const anchor = toolbarAnchorRef.current;
      const headerHeight = window.innerWidth >= 768 ? 80 : 64;
      setPastToolbar(anchor !== null && anchor.getBoundingClientRect().top <= headerHeight);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activeTab]);
  const compact = activeTab === 'products' && pastToolbar;
  // The bar's search box follows the URL's search like the header's does.
  const [barQuery, setBarQuery] = useState('');
  const [syncedQuery, setSyncedQuery] = useState('');
  if (searchQuery !== syncedQuery) {
    setSyncedQuery(searchQuery);
    setBarQuery(searchQuery);
  }

  // Built here because it shows in two places: its own line on phones, and
  // between the pills and Sort from md.
  const barSearch = (
    <form
      role="search"
      action="/shop"
      method="get"
      onSubmit={(e) => {
        e.preventDefault();
        const q = barQuery.trim();
        (document.activeElement as HTMLElement | null)?.blur();
        setSearchQuery(q);
        syncUrl({ query: q }, 'push');
      }}
      className="w-full"
    >
      <label className="bg-fill text-muted focus-within:ring-primary/20 flex h-11 items-center gap-3 rounded-full pr-1.5 pl-4 focus-within:ring-2 md:h-12 md:pl-5">
        <Search className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden />
        <span className="sr-only">Search Thriftverse</span>
        <input
          type="search"
          name="q"
          value={barQuery}
          onChange={(e) => setBarQuery(e.target.value)}
          placeholder="Search for denim, kurtas, books…"
          enterKeyHint="search"
          autoComplete="off"
          className="text-primary placeholder:text-muted min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </label>
    </form>
  );

  const productSentinelRef = useRef<HTMLDivElement>(null);
  const storeSentinelRef = useRef<HTMLDivElement>(null);

  // Personalized "find my match" flow (FeedPromoCard → DiscoverModal → /discover).
  const [discoverOpen, setDiscoverOpen] = useState(false);
  // "Can't find it?" request form, opened from the empty state and the feed's end.
  const [requestOpen, setRequestOpen] = useState(false);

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

  // The filter bar is always on screen, so its filters always apply.
  const [filters, setFilters] = useState<ProductFilters>(NO_FILTERS);

  // Filters start from the URL (a homepage "Under NPR 500" link, or coming
  // back from a product) and are written back to it as they change. The
  // first write waits for the read, or it would wipe the incoming params.
  const filtersLoaded = useRef(false);
  useEffect(() => {
    setFilters(readFilterUrl());
    filtersLoaded.current = true;
  }, []);
  useEffect(() => {
    if (filtersLoaded.current) writeFilterUrl(filters);
  }, [filters]);

  // The shopper's own filter changes. Counted once they settle, since typing a
  // price changes the filters on every keystroke; clearing them isn't counted.
  const filterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (filterTimer.current) clearTimeout(filterTimer.current);
  }, []);
  const changeFilters = (next: ProductFilters) => {
    if (next.city.some((city) => !filters.city.includes(city))) {
      trackClarity(ClarityEvents.DISTRICT_SELECTED);
    }
    if (filterTimer.current) clearTimeout(filterTimer.current);
    filterTimer.current = setTimeout(() => {
      if (filtersApplied(next) || next.sort !== NO_FILTERS.sort) {
        trackClarity(ClarityEvents.FILTER_APPLIED);
      }
    }, 1000);
    setFilters(next);
  };
  const storeDistrict = useMemo(
    () => new Map(initialStores.map((store) => [store.id, districtOf(store)])),
    [initialStores]
  );
  const videoIds = useMemo(
    () => new Set(reels.flatMap((reel) => reel.products.map((product) => product.id))),
    [reels]
  );
  const filterContext = useMemo(
    () => ({
      districtOf: (product: CatalogueProduct) => storeDistrict.get(product.store_id) ?? null,
      videoIds,
    }),
    [storeDistrict, videoIds]
  );

  // The search, narrowed to Women / Men / Kids when one is picked.
  const departmentProducts = useMemo(
    () =>
      inDepartment(
        filterProductsBySearch(initialProducts, searchQuery),
        departmentMap,
        activeDepartment
      ),
    [initialProducts, searchQuery, departmentMap, activeDepartment]
  );
  // Under Women / Men / Kids, only the categories that have pieces for them
  // (plus any already picked, so they can be unpicked).
  const departmentCategoryNames = useMemo(() => {
    if (!activeDepartment) return categoryNames;
    const stocked = new Set(departmentProducts.map((product) => product.category));
    return categoryNames.filter(
      (name) => stocked.has(name) || selectedCategories.includes(name)
    );
  }, [activeDepartment, categoryNames, departmentProducts, selectedCategories]);

  // Everything but the brand, which the brand pills count.
  const unbrandedMatch = useMemo(
    () =>
      inSubcategory(
        filterProductsByCategory(
          departmentProducts,
          selectedCategories
        ),
        subcategoryMap,
        activeSubcategory
      ),
    [departmentProducts, selectedCategories, subcategoryMap, activeSubcategory]
  );
  const matchedProducts = useMemo(
    () => sortProducts(inBrand(unbrandedMatch, activeBrand?.id), 'newest'),
    [unbrandedMatch, activeBrand]
  );
  // Brand pills: approved brands with stock in what the other filters left,
  // most stock first, top 12 then "More brands". Shown under one picked
  // category (like the sub-category pills), or while a brand is picked.
  const brandCounts = useMemo(() => countByBrand(unbrandedMatch), [unbrandedMatch]);
  const brandChips = useMemo(
    () =>
      splitTopBrands(chipBrands(brandList, brandCounts, activeBrand?.id), activeBrand?.id),
    [brandList, brandCounts, activeBrand]
  );
  const showBrandPills =
    (selectedCategories.length === 1 || Boolean(activeBrand)) && brandChips.top.length > 0;
  const brandPill = (brand: BrandLike) => ({
    key: brand.id,
    label: brand.name,
    count: brandCounts[brand.id] ?? 0,
    active: activeBrand?.id === brand.id,
    onClick: () => changeBrand(activeBrand?.id === brand.id ? null : brand.slug),
  });
  const filteredProducts = useMemo(
    () => applyFilters(matchedProducts, filters, filterContext),
    [matchedProducts, filters, filterContext]
  );

  const [storeCity, setStoreCity] = useState<string | null>(null);
  const [storeTag, setStoreTag] = useState<string | null>(null);

  // What each store mostly sells: its two biggest categories.
  const storeTags = useMemo(() => {
    const counts = new Map<string, Map<string, number>>();
    for (const product of initialProducts) {
      const byCategory = counts.get(product.store_id) ?? new Map<string, number>();
      byCategory.set(product.category, (byCategory.get(product.category) ?? 0) + 1);
      counts.set(product.store_id, byCategory);
    }
    const tags = new Map<string, string[]>();
    for (const [storeId, byCategory] of counts) {
      tags.set(
        storeId,
        Array.from(byCategory.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, 2)
          .map(([category]) => category)
      );
    }
    return tags;
  }, [initialProducts]);
  // "Known for" chips: the categories stores lead with, most common first.
  const knownFor = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tags of storeTags.values()) {
      for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([tag]) => tag);
  }, [storeTags]);
  const videoStores = useMemo(
    () => new Set(reels.map((reel) => reel.author.username).filter(Boolean)),
    [reels]
  );
  // Read in the browser after load: the server's day (and timezone) is not
  // the shopper's, and the page itself is cached for a day.
  const today = useSyncExternalStore(
    noSubscribe,
    () => new Date().toDateString(),
    () => null
  );
  const newTodayStores = useMemo(() => {
    const ids = new Set<string>();
    if (!today) return ids;
    for (const product of initialProducts) {
      if (new Date(product.created_at).toDateString() === today) ids.add(product.store_id);
    }
    return ids;
  }, [initialProducts, today]);
  const [storeSort, setStoreSort] = useState<'items' | 'newest'>('items');
  const itemCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of initialProducts) {
      counts.set(product.store_id, (counts.get(product.store_id) ?? 0) + 1);
    }
    return counts;
  }, [initialProducts]);
  const storeCities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const store of initialStores) {
      const city = districtOf(store);
      if (city) counts.set(city, (counts.get(city) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [initialStores]);

  const filteredStores = useMemo(() => {
    let filtered = filterStoresBySearch(initialStores, searchQuery);
    if (storeCity) filtered = filtered.filter((store) => districtOf(store) === storeCity);
    if (storeTag) filtered = filtered.filter((store) => storeTags.get(store.id)?.includes(storeTag));
    return storeSort === 'newest'
      ? sortStores(filtered, 'newest')
      : [...filtered].sort(
          (a, b) => (itemCounts.get(b.id) ?? 0) - (itemCounts.get(a.id) ?? 0)
        );
  }, [initialStores, searchQuery, storeCity, storeTag, storeTags, storeSort, itemCounts]);

  const productFilterKey = `${searchQuery}|${activeDepartment ?? ''}|${selectedCategories.join(',')}|${activeBrand?.id ?? ''}|${JSON.stringify(filters)}`;
  const storeFilterKey = `${searchQuery}|${storeCity}|${storeTag}|${storeSort}`;
  // Start from how far the shopper had scrolled last time, so going back
  // from a product lands on the same cards instead of the first page.
  const [productScroll, setProductScroll] = useState(
    () => feedMemory.products ?? { key: productFilterKey, count: PAGE_SIZE }
  );
  const [storeScroll, setStoreScroll] = useState(
    () => feedMemory.stores ?? { key: storeFilterKey, count: PAGE_SIZE }
  );
  useEffect(() => {
    feedMemory.products = productScroll;
  }, [productScroll]);
  useEffect(() => {
    feedMemory.stores = storeScroll;
  }, [storeScroll]);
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
    setFilters(NO_FILTERS);
    setStoreCity(null);
    setStoreTag(null);
    setSearchQuery('');
    setSelectedCategories([]);
    changeBrand(null);
    syncUrl({ query: '', categories: [] });
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    selectedCategories.length > 0 ||
    Boolean(activeDepartment) ||
    Boolean(activeBrand) ||
    filtersApplied(filters);

  const displayedProducts = filteredProducts.slice(0, visibleProductCount);
  const displayedStores = filteredStores.slice(0, visibleStoreCount);

  // The promo tiles woven into the grid are the products landing experience.
  // They drop out the moment a shopper searches or filters so results stay
  // front and center.
  const showLanding =
    activeTab === 'products' && !hasActiveFilters && filters.sort === 'newest';

  // Each store card shows a mosaic of its own listings and their count.
  const storeListings = useMemo(() => {
    const byStore = new Map<string, { covers: string[]; count: number }>();
    for (const product of initialProducts) {
      const entry = byStore.get(product.store_id) ?? { covers: [], count: 0 };
      entry.count += 1;
      if (product.cover_image && entry.covers.length < 3) {
        entry.covers.push(product.cover_image);
      }
      byStore.set(product.store_id, entry);
    }
    return byStore;
  }, [initialProducts]);

  // Stores featured in the feed: the ones with the fullest mosaics first.
  const featuredStores = useMemo(
    () =>
      initialStores
        .filter((store) => (storeListings.get(store.id)?.covers.length ?? 0) > 0)
        .sort(
          (a, b) =>
            (storeListings.get(b.id)?.covers.length ?? 0) -
            (storeListings.get(a.id)?.covers.length ?? 0)
        )
        .slice(0, 4),
    [initialStores, storeListings]
  );
  // The Stores hero shows a photo from each of the three fullest stores.
  const heroStores = useMemo(
    () =>
      featuredStores.slice(0, 3).map((store) => ({
        id: store.id,
        name: store.name,
        avatar: /^https?:\/\//.test(store.profile_image ?? '') ? store.profile_image : null,
        cover: storeListings.get(store.id)?.covers[0],
      })),
    [featuredStores, storeListings]
  );

  const departmentName = SHOP_DEPARTMENTS.find((d) => d.value === activeDepartment)?.label;
  const heading = searchQuery
    ? `“${searchQuery}”`
    : selectedCategories.length > 0 || activeBrand || departmentName
      ? [departmentName, selectedCategories.join(' & '), activeBrand?.name].filter(Boolean).join(' · ')
      : ALL_PIECES;
  const resultStoreCount = useMemo(
    () => new Set(filteredProducts.map((p) => p.store_id)).size,
    [filteredProducts]
  );

  // The unfiltered feed mixes everything in among the products, scattered
  // at random - a new arrangement on every page load. Filtering or searching
  // shows products only.
  const feedSeed = useFeedSeed();
  const cards: MasonryItem[] = [];
  if (showLanding) {
    const add = (key: string, height: number, node: React.ReactNode) =>
      cards.push({ key, height, node });

    add('trust', TRUST_CARD_HEIGHT, <TrustCard />);
    add('guest', GUEST_CARD_HEIGHT, <GuestCard />);
    FEED_PROMOS.forEach((promo) =>
      add(
        `promo-${promo.id}`,
        FEED_PROMO_HEIGHT,
        <FeedPromoCard promo={promo} onDiscover={() => setDiscoverOpen(true)} />
      )
    );
    reels.forEach((reel) =>
      add(`reel-${reel.id}`, REEL_CARD_HEIGHT, <ReelCard reel={reel} />)
    );
    featuredStores.forEach((store) =>
      add(
        `store-${store.id}`,
        FEED_STORE_CARD_HEIGHT,
        <FeedStoreCard
          store={store}
          covers={storeListings.get(store.id)?.covers ?? []}
          itemCount={storeListings.get(store.id)?.count ?? 0}
        />
      )
    );
    posters.forEach((poster) =>
      add(`poster-${poster.id}`, POSTER_TILE_HEIGHT, <PosterTile poster={poster} />)
    );
  }
  const extras = scatter(cards, feedSeed);

  const feedItems: MasonryItem[] = [];
  let nextExtra = 0;
  displayedProducts.forEach((product, i) => {
    while (nextExtra < extras.length && extras[nextExtra].at <= i) {
      feedItems.push(extras[nextExtra++].item);
    }
    feedItems.push({
      key: product.id,
      height: pinHeight(product.id),
      node: (
        <ProductCard
          product={product}
          currency={product.store?.currency || 'USD'}
          varyAspect
          hasVideo={videoIds.has(product.id)}
          location={storeDistrict.get(product.store_id)}
        />
      ),
    });
  });
  // Once every product is out, cards whose slot was past the end still show.
  if (visibleProductCount >= filteredProducts.length) {
    while (nextExtra < extras.length) feedItems.push(extras[nextExtra++].item);
  }

  return (
    <div className="bg-background min-h-screen pb-[calc(72px+env(safe-area-inset-bottom))] lg:pb-0">
      <ExploreNavbar seamless appNav hidden={pastToolbar} />

      {seoHeader}

      <RequestModal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        categories={categoryNames}
        initialQuery={searchQuery}
        initialCategory={selectedCategories.length === 1 ? selectedCategories[0] : ''}
      />

      <DiscoverModal
        key={discoverOpen ? 'discover-open' : 'discover-closed'}
        open={discoverOpen}
        onClose={() => setDiscoverOpen(false)}
        categories={categoryNames}
        conditions={availableConditions}
      />

      {/* Category row under the header. Below lg the header folds Shop/Stores
          into its menu, so the products/stores switch sits here too. */}
      <div className={`border-border border-b ${activeTab === 'stores' ? 'lg:hidden' : ''}`}>
        <div className="mx-auto max-w-[1440px] px-3 pt-1.5 pb-3 sm:px-5">
          <div className="flex justify-center pb-2 lg:hidden">
            <ExploreTabs
              activeTab={activeTab}
              onTabChange={changeTab}
              productsCount={filteredProducts.length}
              storesCount={filteredStores.length}
            />
          </div>
          {activeTab === 'products' && showDepartmentPills && (
            <SubcategoryPills
              className="pb-2"
              label="Who it's for"
              pills={[
                {
                  key: 'all',
                  label: 'Everyone',
                  active: !activeDepartment,
                  onClick: () => changeDepartment(null),
                },
                ...SHOP_DEPARTMENTS.map((department) => ({
                  key: department.value,
                  label: department.label,
                  active: activeDepartment === department.value,
                  onClick: () =>
                    changeDepartment(activeDepartment === department.value ? null : department.value),
                })),
              ]}
            />
          )}
          {activeTab === 'products' && (
            <CategoryChips
              categories={departmentCategoryNames}
              selected={selectedCategories}
              onChange={changeCategories}
            />
          )}
          {activeTab === 'products' && subcategoryOptions.length > 0 && (
            <SubcategoryPills
              className="pt-2"
              pills={[
                {
                  key: 'all',
                  label: `All ${selectedCategories[0]}`,
                  active: !activeSubcategory,
                  onClick: () => setSubcategoryPick(null),
                },
                ...subcategoryOptions.map((sub) => ({
                  key: sub.id,
                  label: sub.name,
                  active: activeSubcategory === sub.id,
                  onClick: () => setSubcategoryPick(activeSubcategory === sub.id ? null : sub.id),
                })),
              ]}
            />
          )}
          {activeTab === 'products' && showBrandPills && (
            <SubcategoryPills
              className="pt-2"
              label="Brands"
              pills={[
                {
                  key: 'all',
                  label: 'All brands',
                  active: !activeBrand,
                  onClick: () => changeBrand(null),
                },
                ...brandChips.top.map(brandPill),
              ]}
              more={{ label: 'More brands', pills: brandChips.more.map(brandPill) }}
            />
          )}
        </div>
      </div>

      {/* Feed */}
      <section className="mx-auto max-w-[1440px] px-3 pb-10 sm:px-5 sm:pb-14">
        {activeTab === 'products' ? (
          <>
            <div className="pt-4 sm:pt-5">
              <nav aria-label="Breadcrumb" className="text-muted flex flex-wrap gap-1.5 text-[13px]">
                <Link href="/" className="hover:text-primary">
                  Home
                </Link>
                <span aria-hidden>/</span>
                {heading === ALL_PIECES ? (
                  <span aria-current="page" className="text-primary font-semibold">
                    Shop
                  </span>
                ) : (
                  <>
                    <Link
                      href="/shop"
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        resetFilters();
                      }}
                      className="hover:text-primary"
                    >
                      Shop
                    </Link>
                    <span aria-hidden>/</span>
                    <span aria-current="page" className="text-primary max-w-[60vw] truncate font-semibold">
                      {heading}
                    </span>
                  </>
                )}
              </nav>
              <h1 className="mt-2 text-[26px] leading-tight font-extrabold tracking-[-0.03em] sm:text-[30px]">
                {heading}
              </h1>
              <p className="text-muted mt-1 text-sm">
                <b className="text-primary">{filteredProducts.length}</b>{' '}
                {filteredProducts.length === 1 ? 'piece' : 'pieces'}
                {showLanding && reels.length > 0 &&
                  ` and ${reels.length} ${reels.length === 1 ? 'video' : 'videos'}`}{' '}
                from {resultStoreCount} verified {resultStoreCount === 1 ? 'store' : 'stores'}
                {showLanding && ' across Nepal'}
              </p>
            </div>

            {/* Sticks under the site header; once it gets there the header
                slides away and the bar takes the top, with its own search. */}
            <div ref={toolbarAnchorRef} aria-hidden />
            <div
              className={`bg-surface sticky z-30 -mx-3 mt-3 mb-5 flex flex-col gap-2 px-3 py-2.5 shadow-[0_1px_0_#ECE7E2] transition-[top] duration-300 sm:-mx-5 sm:mt-4 sm:px-5 md:flex-row md:items-center md:gap-3 ${
                compact ? 'top-0' : 'top-16 md:top-20 lg:top-[113px]'
              }`}
            >
              {/* Phones: the search gets its own line above the pills. */}
              {compact && <div className="md:hidden">{barSearch}</div>}
              <div className="min-w-0 flex-1">
                <SearchFilters
                  products={matchedProducts}
                  filters={filters}
                  onChange={changeFilters}
                  context={filterContext}
                  resultCount={filteredProducts.length}
                  categories={categoryNames}
                  selectedCategories={selectedCategories}
                  onCategoriesChange={changeCategories}
                  middle={compact ? barSearch : null}
                />
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <>
                {/* Keyed so each search or filter that comes up empty counts. */}
                <TrackOnView key={productFilterKey} event={ClarityEvents.EMPTY_STATE_SEEN} />
                {searchQuery && (
                  <TrackOnView key={searchQuery} event={ClarityEvents.SEARCH_NO_RESULTS} />
                )}
                <EmptyState
                  icon={<Package className="h-8 w-8" strokeWidth={1.6} />}
                  title="No products match your filters"
                  description="Try clearing a filter, widening your search, or browsing a different category. There's more to find."
                  onReset={hasActiveFilters ? resetFilters : undefined}
                  action={{ label: "Can't find it? Tell sellers what you want", onClick: () => setRequestOpen(true) }}
                />
              </>
            ) : (
              <>
                {/* A search that found only a few pieces: the shopper may want
                    something we don't have, so offer to ask sellers right here. */}
                {searchQuery.trim() && filteredProducts.length <= 8 && (
                  <LookingForCard
                    className="mb-5"
                    title={`Not seeing the right ${searchQuery.trim()}?`}
                    body="Tell sellers what you're after and they'll come to you."
                    initialQuery={searchQuery}
                    initialCategory={selectedCategories.length === 1 ? selectedCategories[0] : ''}
                  />
                )}
                {/* Skeleton cards hold the end of the feed while the
                    infinite scroll adds the next batch. */}
                <Masonry
                  key={productFilterKey}
                  maxColumns={4}
                  items={
                    visibleProductCount < filteredProducts.length
                      ? [...feedItems, ...skeletonItems(6)]
                      : feedItems
                  }
                />
                <div ref={productSentinelRef} className="h-1" />
                {filteredProducts.length > PAGE_SIZE && (
                  <div className="flex flex-col items-center gap-3 pt-8">
                    <span className="text-muted text-[13px]">
                      Showing {Math.min(visibleProductCount, filteredProducts.length)} of{' '}
                      {filteredProducts.length} pieces
                    </span>
                    <span aria-hidden className="bg-fill block h-1 w-[220px] overflow-hidden rounded-full">
                      <span
                        className="bg-primary block h-full transition-[width] duration-500"
                        style={{
                          width: `${Math.min(100, (visibleProductCount / filteredProducts.length) * 100)}%`,
                        }}
                      />
                    </span>
                  </div>
                )}
                {visibleProductCount >= filteredProducts.length && (
                  <div className="bg-fill mx-auto mt-10 flex max-w-xl flex-col items-center gap-3 rounded-3xl px-6 py-8 text-center">
                    <b className="text-lg">Didn&apos;t find your piece?</b>
                    <p className="text-muted text-sm">
                      Tell us what you&apos;re after and we&apos;ll look for a seller. We&apos;ll message you on
                      WhatsApp when we find it.
                    </p>
                    <button
                      type="button"
                      onClick={() => setRequestOpen(true)}
                      className="bg-primary text-surface h-11 cursor-pointer rounded-full px-6 text-sm font-bold"
                    >
                      Post what you&apos;re looking for
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <section className="bg-tint-sand mt-4 flex flex-col rounded-3xl px-5 py-6 sm:mt-6 sm:rounded-[32px] sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:py-8 lg:pr-14 lg:pl-10">
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5 lg:max-w-[560px]">
                <h2 className="font-heading text-[34px] leading-[1.05] font-extrabold tracking-[-0.035em] sm:text-[40px] lg:text-[44px]">
                  Stores
                </h2>
                <p className="max-w-[500px] text-[15px] leading-[1.55] text-[#5E4F4C] sm:text-base">
                  Independent thrift sellers across Nepal, each reviewed by Thriftverse before going
                  live. Every store ships nationwide.
                </p>
                <label className="bg-surface text-muted mt-2.5 flex h-[52px] w-full items-center gap-3 rounded-full px-[18px] shadow-[0_6px_20px_-12px_rgba(51,37,34,0.35)] sm:h-14 sm:px-5 lg:max-w-[460px]">
                  <Search className="h-[19px] w-[19px] shrink-0" strokeWidth={2.2} aria-hidden />
                  <span className="sr-only">Search stores</span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      syncUrl({ query: e.target.value });
                    }}
                    placeholder="Search stores by name"
                    autoComplete="off"
                    className="text-primary min-w-0 flex-1 bg-transparent text-base outline-none"
                  />
                </label>
              </div>
              <StoresHeroArt stores={heroStores} />
            </section>

            {/* Same hand-off as the products bar: it sticks under the header,
                then the header slides away and the bar takes the top. */}
            <div ref={toolbarAnchorRef} aria-hidden />
            <StoreFilterBar
              className={pastToolbar ? 'top-0' : 'top-16 md:top-20 lg:top-[113px]'}
              totalCount={initialStores.length}
              cities={storeCities}
              city={storeCity}
              onCityChange={(city) => {
                if (city) trackClarity(ClarityEvents.DISTRICT_SELECTED);
                setStoreCity(city);
              }}
              tags={knownFor}
              tag={storeTag}
              onTagChange={(tag) => {
                if (tag) trackClarity(ClarityEvents.FILTER_APPLIED);
                setStoreTag(tag);
              }}
              sort={storeSort}
              onSortChange={(sort) => {
                trackClarity(ClarityEvents.FILTER_APPLIED);
                setStoreSort(sort);
              }}
            />

            <div className="mt-5 mb-[22px] flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-muted">
                <b className="text-primary">{filteredStores.length}</b>{' '}
                {filteredStores.length === 1 ? 'store' : 'stores'}
              </span>
              {storeCity && (
                <ActiveFilter label={storeCity} onRemove={() => setStoreCity(null)} />
              )}
              {storeTag && <ActiveFilter label={storeTag} onRemove={() => setStoreTag(null)} />}
              {storeCity && storeTag && (
                <button
                  type="button"
                  onClick={() => {
                    setStoreCity(null);
                    setStoreTag(null);
                  }}
                  className="text-primary relative cursor-pointer rounded-full px-1 font-semibold underline underline-offset-2 outline-none before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  Clear all
                </button>
              )}
            </div>

            {filteredStores.length === 0 ? (
              <>
                {/* Not keyed: the store search filters as you type, so this
                    counts the empty state once while it stays on screen. */}
                <TrackOnView event={ClarityEvents.EMPTY_STATE_SEEN} />
                {searchQuery && <TrackOnView event={ClarityEvents.SEARCH_NO_RESULTS} />}
                <EmptyState
                  icon={<Store className="h-8 w-8" strokeWidth={1.6} />}
                  title={storeCity ? `No stores in ${storeCity} yet` : 'No stores match your search'}
                  description={
                    storeCity
                      ? 'Every store ships nationwide, so you can still order from any city.'
                      : 'Try a different name or handle. More makers are joining Thriftverse every week.'
                  }
                  onReset={hasActiveFilters || storeCity || storeTag ? resetFilters : undefined}
                />
              </>
            ) : (
              <>
                <div key={storeFilterKey} className={STORE_GRID}>
                  {displayedStores.map((store) => (
                    <StoreCard
                      key={store.id}
                      profile={store}
                      covers={storeListings.get(store.id)?.covers}
                      itemCount={storeListings.get(store.id)?.count ?? 0}
                      location={districtOf(store)}
                      tags={storeTags.get(store.id)}
                      hasVideos={Boolean(store.store_username && videoStores.has(store.store_username))}
                      newToday={newTodayStores.has(store.id)}
                    />
                  ))}
                  {/* Store-shaped skeletons hold the end while the next batch
                      scrolls in, like the product feed. */}
                  {visibleStoreCount < filteredStores.length &&
                    Array.from({ length: 3 }, (_, i) => (
                      <StoreCardSkeleton key={`skeleton-${i}`} />
                    ))}
                </div>
                <div ref={storeSentinelRef} className="h-1" />
              </>
            )}

            <section className="bg-tint-butter mt-12 flex flex-col items-center gap-3 rounded-3xl px-5 py-8 text-center sm:mt-16 sm:rounded-[32px] sm:px-8 sm:py-11">
              <h2 className="text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">
                Open your own store
              </h2>
              <p className="max-w-[520px] text-[15px] leading-[1.6]">
                Free to open in the Thriftverse app. Get your own link at
                yourname.thriftverse.shop and pay a small fee only when
                something sells.
              </p>
              <Link
                href="/qr-redirect"
                className="bg-primary text-surface mt-1 inline-flex h-12 items-center rounded-full px-6 font-semibold"
              >
                Get the app
              </Link>
            </section>
          </>
        )}
      </section>

      {seoFooter}

      {activeTab === 'products' && <SellBanner />}
      <Footer />

      <AppNav
        active={activeTab === 'products' ? 'shop' : undefined}
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden"
      />
    </div>
  );
}

function ActiveFilter({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${label} filter`}
      className="bg-tint-butter text-primary relative inline-flex h-8 cursor-pointer items-center gap-1 rounded-full pr-2.5 pl-3 font-semibold outline-none before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {label}
      <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
    </button>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  onReset?: () => void;
  action?: { label: string; onClick: () => void };
}

function EmptyState({ icon, title, description, onReset, action }: EmptyStateProps) {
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
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className={`bg-fill text-primary hover:bg-primary/10 inline-flex h-11 cursor-pointer items-center rounded-full px-6 text-sm font-bold ${
            onReset ? 'mt-3' : ''
          }`}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
