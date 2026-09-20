import { fetchFollowList, followCursorOf } from "@/lib/follows";
import type { FollowListKind, FollowPerson } from "@/lib/types/follows";
import { useCallback, useEffect, useRef, useState } from "react";

const PAGE_SIZE = 30;

interface Loaded {
  key: string;
  people: FollowPerson[];
  hasMore: boolean;
  failed: boolean;
}

/**
 * One Followers or Following list, a page at a time (keyset, newest follow
 * first). Loads the first page once `enabled` — each list tab loads the first
 * time it's opened. State is only set when requests resolve.
 */
export function useFollowList(targetId: string | undefined, kind: FollowListKind, enabled: boolean) {
  const key = `${targetId ?? ""}:${kind}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);

  const toLoaded = useCallback(
    (page: FollowPerson[] | null, people: FollowPerson[]): Loaded => ({
      key,
      people,
      hasMore: page !== null && page.length === PAGE_SIZE,
      failed: page === null,
    }),
    [key],
  );

  useEffect(() => {
    if (!enabled || !targetId) return;
    let active = true;
    fetchFollowList(targetId, kind, null, PAGE_SIZE).then((page) => {
      if (active) setLoaded(toLoaded(page, page ?? []));
    });
    return () => {
      active = false;
    };
  }, [enabled, targetId, kind, toLoaded]);

  const current = loaded?.key === key ? loaded : null;

  const loadMore = useCallback(() => {
    if (!targetId || !current || !current.hasMore || inFlight.current) return;
    inFlight.current = true;
    setLoadingMore(true);
    fetchFollowList(targetId, kind, followCursorOf(current.people), PAGE_SIZE).then((page) => {
      inFlight.current = false;
      setLoadingMore(false);
      if (!page) return;
      const seen = new Set(current.people.map((person) => person.id));
      const people = [...current.people, ...page.filter((person) => !seen.has(person.id))];
      setLoaded((prev) => (prev?.key === key ? toLoaded(page, people) : prev));
    });
  }, [targetId, kind, current, key, toLoaded]);

  const refresh = useCallback(async () => {
    if (!targetId) return;
    setRefreshing(true);
    const page = await fetchFollowList(targetId, kind, null, PAGE_SIZE);
    // A failed refresh keeps what's on screen.
    setLoaded((prev) => (page ? toLoaded(page, page) : prev?.key === key ? { ...prev, failed: true } : toLoaded(null, [])));
    setRefreshing(false);
  }, [targetId, kind, key, toLoaded]);

  return {
    people: current?.people ?? [],
    loading: enabled && current === null,
    failed: current?.failed ?? false,
    hasMore: current?.hasMore ?? false,
    loadingMore,
    refreshing,
    loadMore,
    refresh,
  };
}
