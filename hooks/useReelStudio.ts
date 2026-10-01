import { filterReels, studioChips, type StudioFilter } from "@/components/reel-studio/reelStudioModels";
import { useAuth } from "@/contexts/AuthContext";
import { useReelFeed } from "@/hooks/useReelFeed";
import { useReelPicker } from "@/hooks/useReelPicker";
import { countTaggableListings } from "@/lib/reel-tagging";
import { fetchMyReelStats } from "@/lib/reels";
import type { MyReelStats } from "@/lib/types/reels";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";

/** A grid page shows more at once than the full-screen player does. */
const PAGE_SIZE = 18;

interface Loaded {
  userId: string;
  stats: MyReelStats | null;
  taggable: number | null;
}

/**
 * The Reel studio: every reel you've posted with its state, the totals across
 * them, and the way to post another. Everything reloads on focus, so hiding
 * or deleting a reel on its details screen shows here on the way back.
 */
export function useReelStudio() {
  const { user } = useAuth();
  const userId = user?.id;
  const feed = useReelFeed({ scope: "mine", pageSize: PAGE_SIZE });
  const picker = useReelPicker();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [filter, setFilter] = useState<StudioFilter>("all");

  const loadStats = useCallback(async () => {
    if (!userId) return;
    const [stats, taggable] = await Promise.all([fetchMyReelStats(), countTaggableListings(userId)]);
    setLoaded({ userId, stats, taggable });
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats]),
  );

  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([feed.refresh(), loadStats()]);
    setRefreshing(false);
  }, [feed, loadStats]);

  const current = loaded?.userId === userId ? loaded : null;
  const stats = current?.stats ?? null;
  const reels = feed.reels;

  return {
    stats,
    reels,
    visible: useMemo(() => filterReels(reels, filter), [reels, filter]),
    chips: useMemo(() => studioChips(stats), [stats]),
    filter,
    setFilter,
    /** Nothing is for sale, so a new reel would have nothing to tag. */
    nothingToTag: current !== null && current.taggable === 0,
    loading: feed.loading || current === null,
    failed: feed.failed,
    refreshing,
    refresh,
    hasMore: !feed.exhausted,
    loadingMore: feed.loadingMore,
    loadMore: feed.loadMore,
    picker,
  };
}
