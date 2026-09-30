import { useAuth } from "@/contexts/AuthContext";
import { useRefresh } from "@/hooks/useRefresh";
import { fetchPayouts, type Payout } from "@/lib/seller-earnings";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface Loaded {
  userId: string;
  payouts: Payout[];
  failed: boolean;
}

/**
 * A store's withdrawal requests (payment_requests), newest first — the
 * preview on store Earnings and the full list on All transactions. Reloads on
 * focus so an admin's review shows up; a failed reload keeps what's on screen.
 */
export function useStorePayouts() {
  const { user } = useAuth();
  const userId = user?.id;
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const list = await fetchPayouts(userId);
    setLoaded((prev) => ({
      userId,
      payouts: list ?? (prev?.userId === userId ? prev.payouts : []),
      failed: list === null,
    }));
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const { refreshing, onRefresh } = useRefresh(load);
  const current = loaded?.userId === userId ? loaded : null;

  return {
    payouts: current?.payouts ?? [],
    loading: current === null,
    /** The last load failed — show what we have and offer a retry. */
    failed: current?.failed ?? false,
    reload: load,
    refreshing,
    refresh: onRefresh,
  };
}
