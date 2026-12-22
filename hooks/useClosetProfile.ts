import { useAuth } from "@/contexts/AuthContext";
import { useFollows } from "@/hooks/useFollows";
import { useFollowStats } from "@/hooks/useFollowStats";
import { getProductsByStoreId } from "@/lib/database-helpers";
import { fetchOrdersBadge, NO_ORDERS_BADGE, type OrdersBadge } from "@/lib/home-feed";
import { fetchMyListingSaveCounts } from "@/lib/saved-products";
import { fetchSellerSalesCounts } from "@/lib/seller-earnings";
import type { Product } from "@/lib/types/database";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface Listings {
  userId: string;
  items: Product[];
  /** People who saved each listing, by product id. */
  saves: Record<string, number>;
  /** Delivered sales. */
  sold: number;
}

/**
 * Closet profile data: the profile, the user's own listings (every status —
 * active, in review, sold) with save counts, and the stats row (including
 * how many sales were delivered), and whether a bought order is on its way
 * (the dot on the header's bag). Reloads whenever the tab comes into focus,
 * so a just-added item shows up.
 */
export function useClosetProfile() {
  const { user } = useAuth();
  const userId = user?.id;
  const email = user?.email;
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const follows = useFollows();
  const followStats = useFollowStats(userId);
  const [listings, setListings] = useState<Listings | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [ordersBadge, setOrdersBadge] = useState<OrdersBadge>(NO_ORDERS_BADGE);

  const load = useCallback(async () => {
    if (!userId) return;
    dispatch(fetchUserProfile(userId));
    // Its own request, so the grid doesn't wait on the orders lookup.
    fetchOrdersBadge(userId, email).then(setOrdersBadge);
    try {
      const [result, saves, counts] = await Promise.all([
        getProductsByStoreId({ storeId: userId, limit: 1000 }),
        fetchMyListingSaveCounts(),
        fetchSellerSalesCounts(userId),
      ]);
      setListings((prev) => ({
        userId,
        items: result.data ?? [],
        saves,
        // A failed count keeps the last number rather than dropping to zero.
        sold: counts?.sold ?? (prev?.userId === userId ? prev.sold : 0),
      }));
    } catch (error) {
      console.error("Error loading closet listings:", error);
      // Keep what's already on screen; a first load settles on an empty grid
      // rather than skeletons forever.
      setListings((prev) => (prev?.userId === userId ? prev : { userId, items: [], saves: {}, sold: 0 }));
    }
  }, [userId, email, dispatch]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load(); // never rejects
    setRefreshing(false);
  }, [load]);

  const current = listings?.userId === userId ? listings : null;

  return {
    profile,
    listings: current?.items ?? [],
    saveCounts: current?.saves ?? {},
    loading: current === null,
    refreshing,
    refresh,
    /** The bag's number: sales waiting to be sent + purchases on their way. */
    ordersBadge,
    stats: {
      // Delivered sales — tapping it opens Earnings.
      sold: current?.sold ?? 0,
      // Real since 047: people who follow this closet, and who it follows.
      followers: followStats.followers ?? 0,
      following: follows.ready ? follows.count : (followStats.following ?? 0),
    },
  };
}
