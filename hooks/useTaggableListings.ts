import { useAuth } from "@/contexts/AuthContext";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { fetchTaggableListings } from "@/lib/reel-tagging";
import type { Product } from "@/lib/types/database";
import { useCallback, useEffect, useRef, useState } from "react";

/** A closet has tens of items: one load covers them. */
const CLOSET_LIMIT = 200;
/** A store pages through a catalogue instead. */
const STORE_PAGE = 30;

interface Loaded {
  key: string;
  items: Product[];
  hasMore: boolean;
}

/**
 * The listings the tag sheet offers. `searchable` (stores) adds a search box
 * and paging; without it (closets) one load of up to 200 listings, as the
 * sheet has always worked. Results are keyed by the search, so a late page for
 * an old search never lands on a new one.
 */
export function useTaggableListings({ searchable }: { searchable: boolean }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query.trim(), 300);
  const search = searchable ? debounced : "";
  const limit = searchable ? STORE_PAGE : CLOSET_LIMIT;
  const key = `${userId ?? ""}:${search}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchTaggableListings({ userId, query: search, offset: 0, limit }).then((page) => {
      if (active) setLoaded({ key, items: page?.items ?? [], hasMore: page?.hasMore ?? false });
    });
    return () => {
      active = false;
    };
  }, [userId, search, limit, key]);

  const current = loaded?.key === key ? loaded : null;

  const loadMore = useCallback(() => {
    if (!userId || !current?.hasMore || inFlight.current) return;
    inFlight.current = true;
    setLoadingMore(true);
    fetchTaggableListings({ userId, query: search, offset: current.items.length, limit }).then((page) => {
      inFlight.current = false;
      setLoadingMore(false);
      if (!page) return;
      const seen = new Set(current.items.map((item) => item.id));
      const items = [...current.items, ...page.items.filter((item) => !seen.has(item.id))];
      setLoaded((prev) => (prev?.key === key ? { key, items, hasMore: page.hasMore } : prev));
    });
  }, [userId, current, search, limit, key]);

  return {
    listings: current?.items ?? [],
    loading: current === null,
    searchable,
    query,
    setQuery,
    /** A search is typed and still settling or loading. */
    searching: searchable && (query.trim() !== debounced || current === null),
    hasMore: current?.hasMore ?? false,
    loadingMore,
    loadMore,
  };
}
