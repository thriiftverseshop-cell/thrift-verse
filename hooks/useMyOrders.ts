import { useAuth } from "@/contexts/AuthContext";
import { fetchBuyingOrders, fetchSellingOrders, type MyOrder } from "@/lib/my-orders";
import { isOngoing } from "@/lib/order-progress";
import { revenueOf } from "@/lib/seller-earnings";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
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
 * (cards) and past (history rows), plus the seller's balance. Reloads whenever
 * the screen comes back into focus — e.g. after sending a sale to the courier
 * on the order screen, which moves money into pending.
 */
export function useMyOrders() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const revenue = revenueOf(useAppSelector((state) => state.profile.profile?.revenue));
  const userId = user?.id;
  const email = user?.email;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const [buying, selling] = await Promise.all([
      email ? fetchBuyingOrders(email) : Promise.resolve([]),
      fetchSellingOrders(userId),
      // The balance lives on the profile.
      dispatch(fetchUserProfile(userId)),
    ]);
    setLoaded({ userId, buying: buying ?? [], selling: selling ?? [], failed: buying === null || selling === null });
  }, [userId, email, dispatch]);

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
    /** What can be withdrawn now and what's on hold until delivery. */
    earnings: { available: revenue.confirmedAmount, pending: revenue.pendingAmount },
    /** Has sold anything, now or before — the screen shows the sales report link. */
    isSeller:
      (current?.selling.length ?? 0) > 0 ||
      revenue.pendingAmount + revenue.confirmedAmount + revenue.withdrawnAmount > 0,
  };
}
