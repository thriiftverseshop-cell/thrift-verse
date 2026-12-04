'use client';

import {
  getWatchReels,
  type WatchCursor,
  type WatchPage,
  type WatchReel,
} from '@/actions/reels';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { EXPLORE_URL_EVENT } from '@/lib/explore-url';
import { readWatchQuery } from '@/lib/watch-url';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DAY, useNow } from './watch-utils';

export type WatchTab = 'for_you' | 'new' | 'near';

const DISTRICT_KEY = 'thriftverse:watch-district';

interface FeedState {
  reels: WatchReel[];
  cursor: WatchCursor | null;
  tab: WatchTab;
  category: string | null;
  district: string | null;
  query: string;
}

// The Watch page as the shopper left it, for the visit: coming back from a video
// shows the same list without fetching it again. Empty on the first page load,
// so hydration starts from the server's first page.
let remembered: FeedState | null = null;

function savedDistrict() {
  try {
    return window.localStorage.getItem(DISTRICT_KEY);
  } catch {
    return null;
  }
}

function saveDistrict(district: string | null) {
  try {
    if (district) window.localStorage.setItem(DISTRICT_KEY, district);
    else window.localStorage.removeItem(DISTRICT_KEY);
  } catch {
    /* only a convenience */
  }
}

function distinct(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.filter((v): v is string => Boolean(v))));
}

/**
 * The list behind both Watch layouts. Paging and search go to the server; tab,
 * category and district filter what has been loaded, and the layouts keep
 * loading while a filtered list is too short to scroll.
 *
 * `persist` is for the /watch page, which owns `?q=` and the memory above. A
 * video's own page starts its feed at that video instead.
 */
export function useWatchFeed(initial: WatchPage, persist = false) {
  const saved = persist ? remembered : null;
  const [reels, setReels] = useState(() => saved?.reels ?? initial.reels);
  const [cursor, setCursor] = useState(() =>
    saved ? saved.cursor : initial.cursor
  );
  const [tab, setTab] = useState<WatchTab>(() => saved?.tab ?? 'for_you');
  const [category, setCategory] = useState(() => saved?.category ?? null);
  const [district, setDistrict] = useState(() => saved?.district ?? null);
  const [query, setQuery] = useState(() => saved?.query ?? '');
  const [loading, setLoading] = useState(false);

  // What the latest request is for, so an answer to an older search is ignored.
  const queryRef = useRef(saved?.query ?? '');
  const loadingRef = useRef(false);

  useEffect(() => {
    if (persist) remembered = { reels, cursor, tab, category, district, query };
  }, [persist, reels, cursor, tab, category, district, query]);

  const applyQuery = useCallback((next: string) => {
    if (next === queryRef.current) return;
    queryRef.current = next;
    loadingRef.current = true;
    setQuery(next);
    setReels([]);
    setCursor(null);
    setLoading(true);
    getWatchReels({ query: next })
      .then((page) => {
        if (queryRef.current !== next) return;
        setReels(page.reels);
        setCursor(page.cursor);
      })
      .finally(() => {
        if (queryRef.current !== next) return;
        loadingRef.current = false;
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!persist) return;
    const syncFromUrl = () => applyQuery(readWatchQuery());
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener(EXPLORE_URL_EVENT, syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener(EXPLORE_URL_EVENT, syncFromUrl);
    };
  }, [persist, applyQuery]);

  const hasMore = cursor !== null;

  const loadMore = useCallback(() => {
    if (!cursor || loadingRef.current) return;
    const forQuery = queryRef.current;
    loadingRef.current = true;
    setLoading(true);
    getWatchReels({ query: forQuery, cursor })
      .then((page) => {
        if (queryRef.current !== forQuery) return;
        setReels((prev) => {
          const seen = new Set(prev.map((reel) => reel.id));
          return [...prev, ...page.reels.filter((r) => !seen.has(r.id))];
        });
        setCursor(page.cursor);
      })
      .finally(() => {
        if (queryRef.current !== forQuery) return;
        loadingRef.current = false;
        setLoading(false);
      });
  }, [cursor]);

  const selectTab = (next: WatchTab) => {
    setTab(next);
    if (next === 'near' && !district) setDistrict(savedDistrict());
  };

  const selectDistrict = (next: string | null) => {
    if (next && next !== district) trackClarity(ClarityEvents.DISTRICT_SELECTED);
    setDistrict(next);
    saveDistrict(next);
  };

  const selectCategory = (next: string | null) => {
    if (next && next !== category) trackClarity(ClarityEvents.CATEGORY_SELECTED);
    setCategory(next);
  };

  const categories = useMemo(
    () =>
      distinct(
        reels.flatMap((reel) => reel.products.map((p) => p.category))
      ).sort(),
    [reels]
  );
  const districts = useMemo(
    () => distinct(reels.map((reel) => reel.author.district)).sort(),
    [reels]
  );

  const now = useNow();
  const visible = useMemo(
    () =>
      reels.filter((reel) => {
        if (
          tab === 'new' &&
          now !== null &&
          now - new Date(reel.created_at).getTime() >= DAY
        ) {
          return false;
        }
        if (tab === 'near' && district && reel.author.district !== district) {
          return false;
        }
        return (
          !category || reel.products.some((p) => p.category === category)
        );
      }),
    [reels, tab, district, category, now]
  );

  return {
    reels,
    visible,
    tab,
    selectTab,
    category,
    selectCategory,
    categories,
    district,
    selectDistrict,
    districts,
    query,
    hasMore,
    loading,
    loadMore,
    // A new filter arrangement restarts the phone feed from its first video.
    filterKey: `${query}|${tab}|${district}|${category}`,
  };
}

export type WatchFeed = ReturnType<typeof useWatchFeed>;
