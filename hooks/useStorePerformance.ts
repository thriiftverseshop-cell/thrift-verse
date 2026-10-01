import { useAuth } from "@/contexts/AuthContext";
import { useRefresh } from "@/hooks/useRefresh";
import { periodRange, seriesToChart, type EarningsPeriod } from "@/lib/earnings-period";
import { fetchStoreOrders, type StoreOrder } from "@/lib/store-orders";
import { buildInsight, salesDelta, summarizeStoreSales } from "@/lib/store-performance";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";

interface Loaded {
  userId: string;
  /** null when the request failed. */
  orders: StoreOrder[] | null;
}

/**
 * Store Performance (Seller view) for one period, in the same shape as the
 * closet's useSellerPerformance: net revenue against the period before, the
 * daily trend, order numbers, best sellers and a growth insight. The store's
 * orders load whenever the screen comes into focus; changing the period only
 * re-sums what's already loaded.
 */
export function useStorePerformance(initial: EarningsPeriod = "7d") {
  const { user } = useAuth();
  const userId = user?.id;
  const [period, setPeriod] = useState<EarningsPeriod>(initial);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const list = await fetchStoreOrders(userId);
    setLoaded((prev) => ({
      userId,
      // A failed reload keeps what's on screen.
      orders: list ?? (prev?.userId === userId ? prev.orders : null),
    }));
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const { refreshing, onRefresh } = useRefresh(load);

  const current = loaded?.userId === userId ? loaded : null;
  const orders = current?.orders ?? null;
  const range = useMemo(() => periodRange(period), [period]);
  const summary = useMemo(() => (orders ? summarizeStoreSales(orders, range) : null), [orders, range]);
  const delta = summary ? salesDelta(summary) : null;

  return {
    period,
    setPeriod,
    range,
    summary,
    chart: useMemo(() => seriesToChart(summary?.series ?? []), [summary]),
    /** Whole percent against the period before; null with nothing to compare. */
    delta,
    insight: useMemo(() => (summary ? buildInsight(summary.series, delta) : null), [summary, delta]),
    loading: current === null,
    failed: current !== null && current.orders === null,
    refreshing,
    refresh: onRefresh,
  };
}
