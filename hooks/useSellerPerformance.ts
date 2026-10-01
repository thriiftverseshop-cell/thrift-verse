import { useAuth } from "@/contexts/AuthContext";
import { deltaPercent, periodRange, seriesToChart, type EarningsPeriod } from "@/lib/earnings-period";
import { fetchSellerEarningsSummary, type SellerEarningsSummary } from "@/lib/seller-earnings";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";

interface Loaded {
  userId: string;
  period: EarningsPeriod;
  /** null when the request failed. */
  summary: SellerEarningsSummary | null;
}

/**
 * Performance for one period: net revenue against the period before, the
 * daily trend, order numbers and top sellers. Refetches when the period
 * changes and whenever the screen comes back into focus.
 */
export function useSellerPerformance(initial: EarningsPeriod = "7d") {
  const { user } = useAuth();
  const userId = user?.id;
  const [period, setPeriod] = useState<EarningsPeriod>(initial);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const range = useMemo(() => periodRange(period), [period]);

  const load = useCallback(async () => {
    if (!userId) return;
    const summary = await fetchSellerEarningsSummary(range.from, range.to);
    setLoaded({ userId, period, summary });
  }, [userId, period, range]);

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

  const current = loaded && loaded.userId === userId && loaded.period === period ? loaded : null;
  const summary = current?.summary ?? null;

  return {
    period,
    setPeriod,
    range,
    summary,
    chart: useMemo(() => seriesToChart(summary?.series ?? []), [summary]),
    /** Whole percent against the period before; null with nothing to compare. */
    delta: summary ? deltaPercent(summary.totals.net, summary.previous.net) : null,
    loading: current === null,
    failed: current !== null && current.summary === null,
    refreshing,
    refresh,
  };
}
