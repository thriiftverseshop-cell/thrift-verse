import type { ExploreTab } from '@/_components/explore/ExploreTabs';
import {
  NO_FILTERS,
  SORTS,
  type FilterSort,
  type ProductFilters,
} from '@/_components/explore/SearchFilters';

/** Where the marketplace feed lives. '/' is the homepage. */
export const SHOP_PATH = '/shop';

/**
 * The marketplace (/shop) keeps its tab, search and category filters in the URL.
 *
 * It writes the URL with the History API rather than router.push so that
 * toggling a filter stays instant (a real navigation would refetch the whole
 * catalogue), which means nothing else on the page hears about the change.
 * Every write therefore fires this event: ExploreContent re-reads the URL when
 * the site header changes it, and the header mirrors the query and tab when
 * ExploreContent changes them.
 */
export const EXPLORE_URL_EVENT = 'thriftverse:explore-url';

export interface ExploreParams {
  tab: ExploreTab;
  query: string;
  categories: string[];
}

export function readExploreUrl(): ExploreParams {
  const params = new URLSearchParams(window.location.search);
  return {
    tab: (params.get('tab') as ExploreTab) || 'products',
    query: params.get('q') ?? '',
    categories: params.getAll('category'),
  };
}

export function writeExploreUrl(
  next: ExploreParams,
  mode: 'push' | 'replace' = 'replace'
) {
  // Rewrite only the keys the marketplace owns - campaign tags (utm_*, fbclid)
  // ride along on the landing URL and must survive a category toggle.
  const params = new URLSearchParams(window.location.search);
  params.delete('category');
  if (next.tab === 'products') params.delete('tab');
  else params.set('tab', next.tab);
  if (next.query.trim()) params.set('q', next.query);
  else params.delete('q');
  next.categories.forEach((category) => params.append('category', category));

  const search = params.toString();
  if (search === window.location.search.replace(/^\?/, '')) return;

  const url = `${window.location.pathname}${search ? `?${search}` : ''}`;
  // Filters replace the current entry (a debounced search would otherwise
  // bury the back button); a tab switch or a submitted search pushes.
  if (mode === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
  window.dispatchEvent(new Event(EXPLORE_URL_EVENT));
}

/**
 * The feed's filters, from the URL. Read once on mount, so links like the
 * homepage's "Under NPR 500" (/shop?max=500) open the feed already filtered.
 */
export function readFilterUrl(): ProductFilters {
  const params = new URLSearchParams(window.location.search);
  const num = (key: string) => {
    const raw = params.get(key);
    const value = raw === null || raw === '' ? NaN : Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  };
  const sort = params.get('sort') as FilterSort | null;
  return {
    size: params.getAll('size'),
    condition: params.getAll('condition'),
    city: params.getAll('city'),
    min: num('min') ?? 0,
    max: num('max'),
    video: params.get('video') === '1',
    sort: sort && SORTS.some((s) => s.id === sort) ? sort : NO_FILTERS.sort,
  };
}

/**
 * Mirrors the filters into the URL so they survive opening a product and
 * coming back. Replaces the entry and fires no event: nothing else listens.
 */
export function writeFilterUrl(filters: ProductFilters) {
  const params = new URLSearchParams(window.location.search);
  for (const key of ['size', 'condition', 'city', 'min', 'max', 'video', 'sort']) {
    params.delete(key);
  }
  filters.size.forEach((v) => params.append('size', v));
  filters.condition.forEach((v) => params.append('condition', v));
  filters.city.forEach((v) => params.append('city', v));
  if (filters.min > 0) params.set('min', String(filters.min));
  if (filters.max !== null) params.set('max', String(filters.max));
  if (filters.video) params.set('video', '1');
  if (filters.sort !== NO_FILTERS.sort) params.set('sort', filters.sort);

  const search = params.toString();
  if (search === window.location.search.replace(/^\?/, '')) return;
  window.history.replaceState(
    window.history.state,
    '',
    `${window.location.pathname}${search ? `?${search}` : ''}`
  );
}

/** The ?dept= filter (app migration 081): women, men or kids, from the URL. */
export function readDepartmentUrl(): string | null {
  return new URLSearchParams(window.location.search).get('dept') || null;
}

/**
 * Mirrors the Women / Men / Kids pick into the URL, so a shared link and
 * coming back from a product both keep it. Replaces the entry and fires no
 * event, like writeBrandUrl.
 */
export function writeDepartmentUrl(department: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (department) params.set('dept', department);
  else params.delete('dept');

  const search = params.toString();
  if (search === window.location.search.replace(/^\?/, '')) return;
  window.history.replaceState(
    window.history.state,
    '',
    `${window.location.pathname}${search ? `?${search}` : ''}`
  );
}

/** The ?brand=<slug> filter (app migration 075), from the URL. */
export function readBrandUrl(): string | null {
  return new URLSearchParams(window.location.search).get('brand') || null;
}

/**
 * Mirrors the brand pick into the URL, so the product page's brand link
 * (/shop?brand=nike) and coming back from a product both keep it. Replaces
 * the entry and fires no event, like writeFilterUrl.
 */
export function writeBrandUrl(slug: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (slug) params.set('brand', slug);
  else params.delete('brand');

  const search = params.toString();
  if (search === window.location.search.replace(/^\?/, '')) return;
  window.history.replaceState(
    window.history.state,
    '',
    `${window.location.pathname}${search ? `?${search}` : ''}`
  );
}
