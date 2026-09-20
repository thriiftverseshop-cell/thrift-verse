import { useAuth } from "@/contexts/AuthContext";
import { fetchMyReelStats, fetchReels } from "@/lib/reels";
import type { MyReelStats, Reel } from "@/lib/types/reels";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface Loaded {
  userId: string;
  latest: Reel | null;
  stats: MyReelStats | null;
}

/**
 * The store Home's Reels line: the newest reel and what every reel has earned
 * so far. Reloads on focus, so a reel posted from the Create tab shows here
 * on the way back.
 */
export function useStoreReelsSummary(enabled: boolean) {
  const { user } = useAuth();
  const userId = user?.id;
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const load = useCallback(async () => {
    if (!userId || !enabled) return;
    const [page, stats] = await Promise.all([fetchReels({ scope: "mine", limit: 1 }), fetchMyReelStats()]);
    setLoaded({ userId, latest: page?.[0] ?? null, stats });
  }, [userId, enabled]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const current = loaded?.userId === userId ? loaded : null;

  return {
    latest: current?.latest ?? null,
    stats: current?.stats ?? null,
    loading: enabled && current === null,
  };
}
