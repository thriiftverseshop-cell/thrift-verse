import { useAuth } from "@/contexts/AuthContext";
import { shownFollowerCount } from "@/lib/follow-model";
import { fetchFollowStats } from "@/lib/follows";
import type { FollowStats } from "@/lib/types/follows";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loadFollows } from "@/store/followsSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

interface Loaded {
  targetId: string;
  /** null when the stats couldn't be loaded. */
  stats: FollowStats | null;
}

/**
 * Followers / Following for one account, as a profile header shows them. The
 * server counts reload whenever the screen comes back into focus; in between,
 * the viewer's own follow moves the follower count at once (and your own
 * Following count comes straight from your follows).
 */
export function useFollowStats(targetId: string | undefined) {
  const { user } = useAuth();
  const userId = user?.id;
  const dispatch = useAppDispatch();
  const follows = useAppSelector((state) => state.follows);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (userId) dispatch(loadFollows({ userId }));
  }, [userId, dispatch]);

  const load = useCallback(async () => {
    if (!targetId) return;
    const stats = await fetchFollowStats(targetId);
    setLoaded({ targetId, stats });
  }, [targetId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const current = loaded && loaded.targetId === targetId ? loaded : null;
  const stats = current?.stats ?? null;
  const followsReady = userId !== undefined && follows.userId === userId && follows.status === "ready";
  const nowFollowing = followsReady && targetId ? follows.ids.includes(targetId) : (stats?.isFollowing ?? false);
  const isSelf = targetId !== undefined && targetId === userId;

  return {
    stats,
    /** null until the counts load (or if they can't). */
    followers: stats ? shownFollowerCount(stats.followers, stats.isFollowing, nowFollowing) : null,
    following: isSelf && followsReady ? follows.ids.length : (stats?.following ?? null),
    followsYou: stats?.followsYou ?? false,
    /** Your own new followers this week; null for anyone else. */
    newFollowers7d: stats?.newFollowers7d ?? null,
    loading: current === null,
    reload: load,
  };
}
