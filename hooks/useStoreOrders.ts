import { useAuth } from "@/contexts/AuthContext";
import { isOngoing } from "@/lib/order-progress";
import {
  countByFilter,
  fetchStoreOrders,
  isStoreOrderFilter,
  matchesFilter,
  type StoreOrder,
  type StoreOrderFilter,
} from "@/lib/store-orders";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";

interface Loaded {
  userId: string;
  orders: StoreOrder[];
  failed: boolean;
}

/**
 * The store's Orders tab: every order, the status filter (a `?filter=` link
 * picks it — Data & privacy and a cancelled sale send people here), the
 * count behind each chip, and the filtered orders split into in-progress
 * cards and finished rows. Reloads whenever the tab comes into focus.
 */
export function useStoreOrders() {
  const { user } = useAuth();
  const userId = user?.id;
  const { filter: param } = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState<StoreOrderFilter>(isStoreOrderFilter(param) ? param : "pending");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // The tab stays mounted, so a later link with another `?filter=` has to move
  // it too — compared during render, so the right chip is there on first paint.
  const [seenParam, setSeenParam] = useState(param);
  if (param !== seenParam) {
    setSeenParam(param);
    if (isStoreOrderFilter(param)) setFilter(param);
  }

  const load = useCallback(async () => {
    if (!userId) return;
    const list = await fetchStoreOrders(userId);
    setLoaded((prev) => ({
      userId,
      // A failed reload keeps what's on screen.
      orders: list ?? (prev?.userId === userId ? prev.orders : []),
      failed: list === null,
    }));
  }, [userId]);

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

  const current = loaded?.userId === userId ? loaded : null;
  const all = current?.orders;
  const counts = useMemo(() => countByFilter(all ?? []), [all]);
  const visible = useMemo(() => (all ?? []).filter((order) => matchesFilter(order, filter)), [all, filter]);

  return {
    filter,
    setFilter,
    counts,
    /** Still to pack, ship or settle — shown as cards. */
    ongoing: visible.filter(isOngoing),
    /** Delivered, cancelled or refunded — shown as rows. */
    finished: visible.filter((order) => !isOngoing(order)),
    /** The store has no orders at all (not just none under this filter). */
    hasNoOrders: counts.all === 0,
    loading: current === null,
    failed: current?.failed ?? false,
    refreshing,
    refresh,
  };
}
