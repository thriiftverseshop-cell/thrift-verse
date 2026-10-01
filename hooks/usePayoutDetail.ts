import { fetchPayout, type Payout } from "@/lib/seller-earnings";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface Loaded {
  id: string;
  /** null: couldn't load · undefined: no such request. */
  payout: Payout | null | undefined;
}

/** One withdrawal request, reloaded on focus so an admin's approval shows up. */
export function usePayoutDetail(id: string | undefined) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoaded({ id, payout: await fetchPayout(id) });
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const current = loaded?.id === id ? loaded : null;

  return {
    payout: current?.payout ?? null,
    loading: current === null,
    failed: current?.payout === null,
    missing: current !== null && current.payout === undefined,
    refreshing,
    refresh,
  };
}
