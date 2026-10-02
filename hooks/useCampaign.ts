import { useAuth } from "@/contexts/AuthContext";
import { fetchCampaign, type CampaignEntry, type CampaignLoad, type CampaignState } from "@/lib/campaigns";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/**
 * One campaign plus the viewer's entry and qualifying top-up.
 *
 * Cached at module scope per campaign and viewer, like useLiveAds, so reopening
 * the screen from the home banner draws instantly. Unlike ads it refetches on
 * every focus: coming back from the ThriftCoin top-up has to tick the activity,
 * and an admin closing the campaign must show up promptly.
 */

const cache = new Map<string, { state: CampaignState | null; pending: Promise<CampaignLoad> | null }>();

function load(key: string, slug: string): Promise<CampaignLoad> {
  const hit = cache.get(key);
  if (hit?.pending) return hit.pending;

  const entry = { state: hit?.state ?? null, pending: null as Promise<CampaignLoad> | null };
  entry.pending = fetchCampaign(slug).then((result) => {
    if (result.ok) entry.state = result.state;
    entry.pending = null;
    return result;
  });
  cache.set(key, entry);
  return entry.pending;
}

export type CampaignStatus = "loading" | "ready" | "not_found" | "offline" | "failed";

interface Snapshot {
  key: string;
  state: CampaignState | null;
  status: CampaignStatus;
}

const fromCache = (key: string): Snapshot => {
  const state = cache.get(key)?.state ?? null;
  return { key, state, status: state ? "ready" : "loading" };
};

export function useCampaign(slug: string) {
  const { user } = useAuth();
  const key = `${slug}:${user?.id ?? "guest"}`;
  const [snapshot, setSnapshot] = useState<Snapshot>(() => fromCache(key));
  const [refreshing, setRefreshing] = useState(false);
  // A different viewer (sign-in from the guest state) starts from their own
  // cache rather than the previous viewer's entry.
  const current = snapshot.key === key ? snapshot : fromCache(key);

  const apply = useCallback(
    (result: CampaignLoad) => {
      setSnapshot((prev) => {
        const base = prev.key === key ? prev : fromCache(key);
        if (result.ok) return { key, state: result.state, status: "ready" };
        // Keep showing what we had if a refetch fails (offline on the way back).
        return base.state ? base : { ...base, status: result.reason };
      });
    },
    [key],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      load(key, slug).then((result) => {
        if (active) apply(result);
      });
      return () => {
        active = false;
      };
    }, [key, slug, apply]),
  );

  /** Pull-to-refresh and the retry button. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      apply(await load(key, slug));
    } finally {
      setRefreshing(false);
    }
  }, [key, slug, apply]);

  /** After a successful submit, show the entry without waiting on a refetch. */
  const markEntered = useCallback(
    (entry: CampaignEntry) => {
      setSnapshot((prev) => {
        if (prev.key !== key || !prev.state) return prev;
        const state = { ...prev.state, entry, topup: null, topupPending: false };
        const cached = cache.get(key);
        if (cached) cached.state = state;
        return { ...prev, state };
      });
    },
    [key],
  );

  return { state: current.state, status: current.status, refreshing, refresh, markEntered };
}
