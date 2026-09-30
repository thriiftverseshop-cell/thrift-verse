import { useAuth } from "@/contexts/AuthContext";
import { fetchReels } from "@/lib/reels";
import type { Reel } from "@/lib/types/reels";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface MyReels {
  userId: string;
  items: Reel[];
}

/**
 * The closet's own reels for Me → Reels (Flow 04 O1) — every state, including
 * the ones only the owner can see (in review, hidden, removed). Reloads on
 * focus, so a reel posted a second ago is at the top when you land back here.
 */
export function useMyReels(enabled: boolean = true) {
  const { user } = useAuth();
  const userId = user?.id;
  const [reels, setReels] = useState<MyReels | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const items = await fetchReels({ scope: "mine", limit: 30 });
    // null means the load failed — keep what's on screen rather than blanking
    // a grid the seller was just looking at.
    if (items) setReels({ userId, items });
    else setReels((prev) => (prev?.userId === userId ? prev : { userId, items: [] }));
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      if (enabled) void load();
    }, [enabled, load])
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  return {
    reels: reels && reels.userId === userId ? reels.items : [],
    /** True until the first load for this user lands. */
    loading: !reels || reels.userId !== userId,
    refreshing,
    refresh,
    reload: load,
  };
}
