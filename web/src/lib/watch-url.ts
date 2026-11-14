import { EXPLORE_URL_EVENT } from '@/lib/explore-url';

/**
 * The Watch page's video search lives in `?q=`, written with the History API
 * like the marketplace's filters, so the header's search box and the page stay
 * in step without a navigation. It shares the marketplace's change event.
 */
export function readWatchQuery(): string {
  return new URLSearchParams(window.location.search).get('q') ?? '';
}

export function writeWatchQuery(query: string) {
  const url = query ? `/watch?q=${encodeURIComponent(query)}` : '/watch';
  window.history.pushState(null, '', url);
  window.dispatchEvent(new Event(EXPLORE_URL_EVENT));
}
