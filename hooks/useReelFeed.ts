import { useAuth } from "@/contexts/AuthContext";
import { Events, track } from "@/lib/analytics/events";
import {
  cursorOf,
  fetchReels,
  recordReelProductTap,
  recordReelView,
  setReelLiked,
} from "@/lib/reels";
import type { Reel, ReelCursor, ReelScope } from "@/lib/types/reels";
import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_PAGE_SIZE = 6;

export interface UseReelFeedOptions {
  scope: ReelScope;
  /** 'following' and 'user' scopes. */
  userIds?: string[];
  /** 'search' scope. */
  query?: string;
  /** Reels already loaded elsewhere (a grid tap), so the player opens instantly. */
  initialReels?: Reel[];
  enabled?: boolean;
  /** Reels per page. A grid shows more at once than a full-screen player. */
  pageSize?: number;
}

/**
 * One reel feed: a page at a time, newest first, with the likes and the view
 * counting that go with watching.
 *
 * Paging is a keyset cursor rather than an offset — on a live feed, new reels
 * land between pages and an offset would silently skip whatever they pushed
 * down.
 */
export function useReelFeed({
  scope,
  userIds,
  query,
  initialReels,
  enabled = true,
  pageSize = DEFAULT_PAGE_SIZE,
}: UseReelFeedOptions) {
  const { user } = useAuth();
  const userId = user?.id;

  const [reels, setReels] = useState<Reel[]>(initialReels ?? []);
  const [loading, setLoading] = useState(!initialReels?.length);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const cursor = useRef<ReelCursor | null>(initialReels?.length ? cursorOf(initialReels) : null);
  /** Reels whose view we already counted this session. */
  const viewed = useRef(new Set<string>());
  const key = `${scope}:${(userIds ?? []).join(",")}:${query ?? ""}`;
  const loadedKey = useRef<string | null>(initialReels?.length ? key : null);

  const load = useCallback(
    async (reset: boolean) => {
      if (!enabled) return;
      if (reset) {
        setLoading(true);
        cursor.current = null;
        setExhausted(false);
      } else {
        if (exhausted || loadingMore) return;
        setLoadingMore(true);
      }

      const page = await fetchReels({
        scope,
        userIds,
        query,
        cursor: reset ? null : cursor.current,
        limit: pageSize,
      });

      if (page === null) {
        // Offline, or the migration isn't applied — V6c, not "no reels".
        setFailed(true);
      } else {
        setFailed(false);
        setReels((current) => {
          const next = reset ? page : [...current, ...page];
          cursor.current = cursorOf(next);
          return next;
        });
        if (page.length < pageSize) setExhausted(true);
      }

      setLoading(false);
      setLoadingMore(false);
    },
    [enabled, exhausted, loadingMore, pageSize, query, scope, userIds]
  );

  // Reload when the scope itself changes (For You → Following, new search).
  useEffect(() => {
    if (!enabled || loadedKey.current === key) return;
    loadedKey.current = key;
    void load(true);
  }, [enabled, key, load]);

  const loadMore = useCallback(() => {
    void load(false);
  }, [load]);

  const refresh = useCallback(async () => {
    viewed.current.clear();
    await load(true);
  }, [load]);

  /** Optimistic like, rolled back if the write fails. */
  const toggleLike = useCallback(
    async (reelId: string) => {
      if (!userId) return false;
      let nextLiked = false;
      setReels((current) =>
        current.map((reel) => {
          if (reel.id !== reelId) return reel;
          nextLiked = !reel.isLiked;
          return {
            ...reel,
            isLiked: nextLiked,
            likeCount: Math.max(0, reel.likeCount + (nextLiked ? 1 : -1)),
          };
        })
      );

      const ok = await setReelLiked(userId, reelId, nextLiked);
      if (!ok) {
        setReels((current) =>
          current.map((reel) =>
            reel.id === reelId
              ? {
                  ...reel,
                  isLiked: !nextLiked,
                  likeCount: Math.max(0, reel.likeCount + (nextLiked ? -1 : 1)),
                }
              : reel
          )
        );
      }
      return ok;
    },
    [userId]
  );

  /** Counts a view once per reel per session; the server dedupes per day. */
  const markViewed = useCallback((reelId: string) => {
    if (viewed.current.has(reelId)) return;
    viewed.current.add(reelId);
    // Same rule as the view count: two seconds of playback, once per reel.
    track(Events.REEL_VIEWED);
    void recordReelView(reelId);
  }, []);

  const markProductTap = useCallback((reelId: string, productId: string) => {
    track(Events.REEL_PRODUCT_TAPPED);
    void recordReelProductTap(reelId, productId);
  }, []);

  return {
    reels,
    loading,
    loadingMore,
    failed,
    /** No more pages — the feed can show "You're all caught up" (V5b). */
    exhausted,
    loadMore,
    refresh,
    toggleLike,
    markViewed,
    markProductTap,
  };
}
