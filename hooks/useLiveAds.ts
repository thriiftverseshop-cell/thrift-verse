import { useAuth } from "@/contexts/AuthContext";
import { fetchLiveAds, type AdPlacement, type LiveAd } from "@/lib/ads";
import { useCallback, useEffect, useState } from "react";

/**
 * Live admin ads for one placement.
 *
 * Cached at module scope for five minutes per placement and audience, like
 * useFreeDeliveryCampaign: Home and Explore remount often, and an ad an admin
 * starts or pauses showing up a few minutes late is fine for promotions.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;

const cache = new Map<string, { at: number; value: LiveAd[] | null; pending: Promise<LiveAd[]> }>();

function load(placement: AdPlacement, isGuest: boolean, force = false): Promise<LiveAd[]> {
  const key = `${placement}:${isGuest ? "guest" : "user"}`;
  const hit = cache.get(key);
  if (hit && !force && Date.now() - hit.at < CACHE_TTL_MS) return hit.pending;

  const entry = { at: Date.now(), value: hit?.value ?? null, pending: Promise.resolve([] as LiveAd[]) };
  entry.pending = fetchLiveAds(placement, isGuest).then((ads) => {
    entry.value = ads;
    return ads;
  });
  cache.set(key, entry);
  return entry.pending;
}

export function useLiveAds(placement: AdPlacement) {
  const { user } = useAuth();
  const isGuest = !user;
  const key = `${placement}:${isGuest ? "guest" : "user"}`;
  const [ads, setAds] = useState<LiveAd[]>(() => cache.get(key)?.value ?? []);

  useEffect(() => {
    let active = true;
    load(placement, isGuest).then((list) => {
      if (active) setAds(list);
    });
    return () => {
      active = false;
    };
  }, [placement, isGuest]);

  /** For pull-to-refresh: skips the cache. */
  const refresh = useCallback(async () => {
    setAds(await load(placement, isGuest, true));
  }, [placement, isGuest]);

  return { ads, refresh };
}
