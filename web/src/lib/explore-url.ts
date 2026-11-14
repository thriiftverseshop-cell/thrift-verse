import type { ExploreTab } from '@/_components/explore/ExploreTabs';

/**
 * The marketplace ('/') keeps its tab, search and category filters in the URL.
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
