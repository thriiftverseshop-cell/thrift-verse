import { useAuth } from "@/contexts/AuthContext";
import { useFollowStats } from "@/hooks/useFollowStats";
import { useInfluencerEnabled } from "@/hooks/useIsClosetLayout";
import { getProductsByStoreId } from "@/lib/database-helpers";
import { revenueOf } from "@/lib/seller-earnings";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { fetchStoreOrders, weeklySales } from "@/lib/store-orders";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { profileRoleLabel } from "@/lib/profile-role";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

interface Loaded {
  userId: string;
  productCount: number;
  /** This week against last, as a percent; null with nothing to compare. */
  weekDelta: number | null;
}

/**
 * The store Profile tab (Seller view): who the store is — name, handle, bio,
 * photo, its marks and its three counts — plus the two numbers the profile
 * leads out on, the balance and this week's trend.
 *
 * It counts products rather than listing them; the shelf itself is My Shop
 * (useStoreShop). Everything reloads on focus, so a just-added item is counted.
 */
export function useStoreProfile() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const userId = user?.id;
  const profile = useAppSelector((state) => state.profile.profile);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const follows = useFollowStats(userId);
  const influencerEnabled = useInfluencerEnabled();

  const load = useCallback(async () => {
    if (!userId) return;
    dispatch(fetchUserProfile(userId));
    try {
      const [result, orders] = await Promise.all([
        getProductsByStoreId({ storeId: userId, limit: 1000 }),
        fetchStoreOrders(userId),
      ]);
      setLoaded((prev) => ({
        userId,
        productCount: result.data?.length ?? 0,
        // A failed order load keeps the last trend rather than showing a false level week.
        weekDelta: orders ? weeklySales(orders).delta : prev?.userId === userId ? prev.weekDelta : null,
      }));
    } catch {
      // A failed reload keeps what's on screen.
      setLoaded((prev) => ({
        userId,
        productCount: prev?.userId === userId ? prev.productCount : 0,
        weekDelta: prev?.userId === userId ? prev.weekDelta : null,
      }));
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

  const current = loaded?.userId === userId ? loaded : null;
  const username = profile?.store_username || null;

  return {
    /** The store's own id — its follower and following lists. */
    userId,
    name: profile?.name || username || "Store",
    /** The store's @handle without the "@". */
    handle: username,
    bio: profile?.bio?.trim() || null,
    avatarUri: profile?.profile_image ? getProfileImageUrl(profile.profile_image) : null,
    /** "Store", "Store · Influencer", or "Thrifter · Influencer" for a closet influencer in Seller view. */
    roleLabel: profileRoleLabel(profile?.seller_type, influencerEnabled && profile?.is_influencer),
    isFounder: Boolean(profile?.is_founder),
    isVerified: profile?.verification_status === "approved",
    hasUnreadNotifications: unreadCount > 0,
    /** The three numbers under the name; nulls until the follow counts land. */
    stats: {
      products: current?.productCount ?? 0,
      followers: follows.followers,
      following: follows.following,
    },
    /** Ready to withdraw — the Earnings tile. */
    balance: revenueOf(profile?.revenue).confirmedAmount,
    weekDelta: current?.weekDelta ?? null,
    refreshing,
    refresh,
  };
}
