import type { Page } from "@/lib/explore-search";
import { useCallback, useEffect, useRef, useState } from "react";

interface Loaded<T> {
  key: string;
  items: T[];
  /** Rows fetched so far, duplicates included — where the next page starts. */
  offset: number;
  count: number;
  done: boolean;
  /** The first page's request failed (null), so the empty list means nothing. */
  failed: boolean;
}

/**
 * Paginated list for `fetchPage`, restarting whenever `key` changes (new query
 * or filters). `fetchPage` must be memoised with the same inputs as `key`.
 * State is only set when requests resolve — never synchronously in an effect.
 */
export function usePagedList<T extends { id: string }>(
  key: string,
  fetchPage: (offset: number, limit: number) => Promise<Page<T> | null>,
  pageSize = 20,
) {
  const [page, setPage] = useState<Loaded<T> | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);

  const toLoaded = useCallback(
    (result: Page<T> | null, items: T[], offset: number): Loaded<T> => ({
      key,
      items,
      offset,
      count: result?.count ?? items.length,
      done: !result || result.data.length < pageSize || offset >= result.count,
      failed: !result && offset === 0,
    }),
    [key, pageSize],
  );

  useEffect(() => {
    let active = true;
    fetchPage(0, pageSize).then((result) => {
      if (active) setPage(toLoaded(result, result?.data ?? [], result?.data.length ?? 0));
    });
    return () => {
      active = false;
    };
  }, [fetchPage, pageSize, toLoaded]);

  const current = page?.key === key ? page : null;

  const loadMore = useCallback(() => {
    if (!current || current.done || inFlight.current) return;
    inFlight.current = true;
    setLoadingMore(true);
    fetchPage(current.offset, pageSize).then((result) => {
      inFlight.current = false;
      setLoadingMore(false);
      if (!result) return;
      const seen = new Set(current.items.map((item) => item.id));
      const items = [...current.items, ...result.data.filter((item) => !seen.has(item.id))];
      setPage((prev) => (prev?.key === key ? toLoaded(result, items, current.offset + result.data.length) : prev));
    });
  }, [current, fetchPage, pageSize, key, toLoaded]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const result = await fetchPage(0, pageSize);
    if (result) setPage(toLoaded(result, result.data, result.data.length));
    setRefreshing(false);
  }, [fetchPage, pageSize, toLoaded]);

  return {
    items: current?.items ?? [],
    count: current?.count ?? 0,
    loading: current === null,
<<<<<<< Updated upstream
    /** Every page is in — nothing more will load. */
    done: current?.done ?? false,
=======
    failed: current?.failed ?? false,
>>>>>>> Stashed changes
    loadingMore,
    refreshing,
    loadMore,
    refresh,
  };
}
