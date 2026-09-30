import { getNCMOrderStatus, type NCMOrderStatusItem } from "@/lib/ncm-helpers";
import { useEffect, useState } from "react";

interface Loaded {
  ncmOrderId: number;
  events: NCMOrderStatusItem[];
  error: string | null;
}

const newestFirst = (a: NCMOrderStatusItem, b: NCMOrderStatusItem) =>
  new Date(b.added_time).getTime() - new Date(a.added_time).getTime();

/**
 * The courier's status history for one NCM order, newest first. Fetched live
 * from NCM (their API allows ~200 calls a day, so only on open and on pull to
 * refresh — bump `refreshTrigger`). The first load waits a moment so it
 * doesn't race the sync that runs right after an NCM order is created.
 */
export function useCourierTimeline(ncmOrderId: number | null | undefined, refreshTrigger: number) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!ncmOrderId) return;
    let active = true;
    const timer = setTimeout(
      () => {
        getNCMOrderStatus(ncmOrderId)
          .then((result) => {
            if (!active) return;
            if (result.success && result.data) {
              const events = Array.isArray(result.data) ? [...result.data].sort(newestFirst) : [];
              setLoaded({ ncmOrderId, events, error: null });
            } else {
              setLoaded({ ncmOrderId, events: [], error: result.error || "Couldn't load tracking" });
            }
          })
          .catch(() => {
            if (active) setLoaded({ ncmOrderId, events: [], error: "Couldn't reach the courier" });
          });
      },
      refreshTrigger > 0 ? 0 : 1500,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [ncmOrderId, refreshTrigger]);

  const current = loaded?.ncmOrderId === ncmOrderId ? loaded : null;
  return {
    events: current?.events ?? [],
    error: current?.error ?? null,
    loading: !!ncmOrderId && !current,
  };
}
