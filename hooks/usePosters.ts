import { fetchPosters, type Poster, type PosterSpot } from "@/lib/posters";
import { useCallback, useEffect, useState } from "react";

/**
 * Live posters for one spot (campaigns first).
 *
 * Cached at module scope for five minutes per spot: Home remounts often, and a
 * poster an admin starts or pauses showing up a few minutes late is fine.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;

const cache = new Map<PosterSpot, { at: number; value: Poster[] | null; pending: Promise<Poster[]> }>();

function load(spot: PosterSpot, force = false): Promise<Poster[]> {
  const hit = cache.get(spot);
  if (hit && !force && Date.now() - hit.at < CACHE_TTL_MS) return hit.pending;

  const entry = { at: Date.now(), value: hit?.value ?? null, pending: Promise.resolve([] as Poster[]) };
  entry.pending = fetchPosters(spot).then((posters) => {
    entry.value = posters;
    return posters;
  });
  cache.set(spot, entry);
  return entry.pending;
}

export function usePosters(spot: PosterSpot) {
  const [posters, setPosters] = useState<Poster[]>(() => cache.get(spot)?.value ?? []);

  useEffect(() => {
    let active = true;
    load(spot).then((list) => {
      if (active) setPosters(list);
    });
    return () => {
      active = false;
    };
  }, [spot]);

  /** For pull-to-refresh: skips the cache. */
  const refresh = useCallback(async () => {
    setPosters(await load(spot, true));
  }, [spot]);

  return { posters, refresh };
}
