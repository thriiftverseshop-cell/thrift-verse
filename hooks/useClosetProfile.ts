import { useAuth } from "@/contexts/AuthContext";
import { STORED_SETS, useStoredStringSet } from "@/hooks/useStoredStringSet";
import { getProductsByStoreId } from "@/lib/database-helpers";
import { fetchMyListingSaveCounts } from "@/lib/saved-products";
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
}

/**
 * Closet profile data: the profile, the user's own listings (every status —
 * active, in review, sold) with save counts, and the stats row. Reloads
 * whenever the tab comes into focus, so a just-added item shows up.
 */
export function useClosetProfile() {
  const { user } = useAuth();
  const userId = user?.id;
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const following = useStoredStringSet(STORED_SETS.followedStores);
  const [listings, setListings] = useState<Listings | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    dispatch(fetchUserProfile(userId));
    try {
      const [result, saves] = await Promise.all([
        getProductsByStoreId({ storeId: userId, limit: 1000 }),
        fetchMyListingSaveCounts(),
      ]);
      setListings({ userId, items: result.data ?? [], saves });
    } catch (error) {
      console.error("Error loading closet listings:", error);
      // Keep what's already on screen; a first load settles on an empty grid
      // rather than skeletons forever.
      setListings((prev) => (prev?.userId === userId ? prev : { userId, items: [], saves: {} }));
    }
  }, [userId, dispatch]);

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
    stats: {
      listings: current?.items.length ?? 0,
      // No followers backend yet — nobody can follow a closet in the app.
      followers: 0,
      // Stores followed from Explore on this device.
      following: following.count,
    },
  };
}
