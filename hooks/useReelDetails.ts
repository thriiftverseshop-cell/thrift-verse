import { Events, track } from "@/lib/analytics/events";
import { deleteReel, fetchReel, setReelHidden } from "@/lib/reels";
import type { Reel } from "@/lib/types/reels";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";

/**
 * The owner's reel page: the reel with its numbers, and the three things you
 * can still do to a posted reel (Flow 04 O2) — edit, hide, delete.
 *
 * Refetches on focus, so coming back from the edit screen shows the new
 * caption and tags without a manual refresh.
 */
export function useReelDetails(reelId: string) {
  const router = useRouter();
  const [reel, setReel] = useState<Reel | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const found = await fetchReel(reelId);
    setReel(found);
    setLoading(false);
  }, [reelId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  /** A hidden reel is only visible to its owner; its numbers are kept. */
  const toggleHidden = async () => {
    if (!reel || busy) return false;
    setBusy(true);
    const ok = await setReelHidden(reel.id, reel.state !== "hidden");
    setBusy(false);
    if (ok) void load();
    return ok;
  };

  /** Resolves true once the reel is gone — this screen has already closed. */
  const remove = async () => {
    if (!reel || busy) return false;
    setBusy(true);
    const ok = await deleteReel(reel.id);
    setBusy(false);
    if (ok) {
      track(Events.REEL_DELETED);
      router.back();
    }
    return ok;
  };

  return {
    reel,
    loading,
    busy,
    toggleHidden,
    remove,
    edit: () => reel && router.push(`/reel/${reel.id}/edit` as never),
    watch: () => reel && router.push(`/reel/${reel.id}?source=mine` as never),
  };
}
