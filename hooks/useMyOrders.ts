import { useAuth } from "@/contexts/AuthContext";
import { fetchBuyingOrders, fetchSellingOrders, type MyOrder } from "@/lib/my-orders";
import { isOngoing } from "@/lib/order-progress";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface Loaded {
  userId: string;
  buying: MyOrder[];
  selling: MyOrder[];
  failed: boolean;
}

function split(orders: MyOrder[]) {
  return { ongoing: orders.filter(isOngoing), past: orders.filter((order) => !isOngoing(order)) };
}

/**
 * My Orders data: what you bought and what you sold, each split into ongoing
 * (cards) and past (history rows). Reloads whenever the screen comes back
 * into focus — e.g. after sending a sale to the courier on the order screen.
 */
export function useMyOrders() {
  const { user } = useAuth();
  const userId = user?.id;
  const email = user?.email;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const [buying, selling] = await Promise.all([
      email ? fetchBuyingOrders(email) : Promise.resolve([]),
      fetchSellingOrders(userId),
    ]);
    setLoaded({ userId, buying: buying ?? [], selling: selling ?? [], failed: buying === null || selling === null });
  }, [userId, email]);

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

  return {
    buying: split(current?.buying ?? []),
    selling: split(current?.selling ?? []),
    loading: current === null,
    /** A list couldn't be loaded — show what we have and offer a retry. */
    failed: current?.failed ?? false,
    refreshing,
    refresh,
  };
}
