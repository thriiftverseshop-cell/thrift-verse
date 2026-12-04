import { useAuth } from "@/contexts/AuthContext";
import { Events, track } from "@/lib/analytics/events";
import { periodRange } from "@/lib/earnings-period";
import { fetchSellingOrders, type MyOrder } from "@/lib/my-orders";
import { isOngoing } from "@/lib/order-progress";
import {
  fetchPayouts,
  fetchSellerEarningsSummary,
  MIN_WITHDRAWAL,
  requestWithdrawal,
  revenueOf,
  type Payout,
  type SellerEarningsSummary,
  type WithdrawResult,
} from "@/lib/seller-earnings";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile, setProfile } from "@/store/profileSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface Loaded {
  userId: string;
  month: SellerEarningsSummary | null;
  sales: MyOrder[];
  payouts: Payout[];
  failed: boolean;
}

/**
 * The Earnings hub: the balance (profile.revenue), this month's summary, every
 * sale and every withdrawal. Reloads whenever the screen comes back into focus
 * — after shipping an order, or changing the payout method.
 */
export function useSellerEarnings() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const userId = user?.id;
  const profile = useAppSelector((state) => state.profile.profile);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const month = periodRange("this_month");
    const [summary, sales, payouts] = await Promise.all([
      fetchSellerEarningsSummary(month.from, month.to),
      fetchSellingOrders(userId),
      fetchPayouts(userId),
      dispatch(fetchUserProfile(userId)),
    ]);
    setLoaded({
      userId,
      month: summary,
      sales: sales ?? [],
      payouts: payouts ?? [],
      failed: summary === null || sales === null || payouts === null,
    });
  }, [userId, dispatch]);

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

  /** Files the request; the balance comes back from the database, so the screen never guesses it. */
  const withdraw = useCallback(
    async (amount: number, note: string): Promise<WithdrawResult> => {
      const result = await requestWithdrawal(amount, note);
      if (result.ok) {
        track(Events.PAYOUT_REQUESTED);
        if (profile) dispatch(setProfile({ ...profile, revenue: result.revenue }));
        await load();
      }
      return result;
    },
    [dispatch, load, profile],
  );

  const current = loaded?.userId === userId ? loaded : null;
  const sales = current?.sales ?? [];
  const revenue = revenueOf(profile?.revenue);
  const paymentUsername = profile?.payment_username ?? null;

  return {
    available: revenue.confirmedAmount,
    pending: revenue.pendingAmount,
    withdrawn: revenue.withdrawnAmount,
    /** Asked for and not yet sent. */
    requested: (current?.payouts ?? [])
      .filter((payout) => payout.status === "pending" || payout.status === "approved")
      .reduce((sum, payout) => sum + Number(payout.amount || 0), 0),
    month: current?.month ?? null,
    monthLabel: periodRange("this_month").label,
    sales: { ongoing: sales.filter(isOngoing), past: sales.filter((order) => !isOngoing(order)), all: sales },
    payouts: current?.payouts ?? [],
    paymentUsername,
    canWithdraw: !!paymentUsername && revenue.confirmedAmount >= MIN_WITHDRAWAL,
    loading: current === null,
    /** Something couldn't be loaded — show what we have and offer a retry. */
    failed: current?.failed ?? false,
    refreshing,
    refresh,
    withdraw,
  };
}
