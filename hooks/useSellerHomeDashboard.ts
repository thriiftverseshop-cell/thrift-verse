import { useAuth } from "@/contexts/AuthContext";
import { useRefresh } from "@/hooks/useRefresh";
import { emptySellerDashboard, fetchSellerDashboard, type SellerDashboard } from "@/lib/seller-dashboard";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/**
 * Store dashboard data for the seller Home: the viewer, the buyer/seller view
 * they're in, revenue, recent orders and the weekly chart.
 */
export function useSellerHomeDashboard() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  const uiHydrated = useAppSelector((state) => state.ui.hydrated);
  const [dashboard, setDashboard] = useState<SellerDashboard>(emptySellerDashboard);

  const userId = user?.id;
  // Seller data only loads once the view is known (avoids a flash of seller
  // content for users who persisted into buyer view) and only in seller view.
  const canLoad = Boolean(userId) && uiHydrated && homeMode === "seller";

  const load = useCallback(async () => {
    if (!userId || !canLoad) return null;
    dispatch(fetchUserProfile(userId));
    return fetchSellerDashboard(userId);
  }, [userId, canLoad, dispatch]);

  // Runs on first focus, on every return to Home, and when the view changes.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      load().then((data) => {
        if (active && data) setDashboard(data);
      });
      return () => {
        active = false;
      };
    }, [load]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      const data = await load();
      if (data) setDashboard(data);
    }, [load]),
  );

  return {
    profile,
    homeMode,
    /** false until the persisted buyer/seller view is known — show a loader. */
    isViewReady: uiHydrated && Boolean(homeMode),
    firstName: (profile?.name || "there").split(" ")[0],
    avatarUrl: profile?.profile_image ? getProfileImageUrl(profile.profile_image) : null,
    unreadCount,
    revenue: profile?.revenue ?? null,
    recentOrders: dashboard.recentOrders,
    weekly: dashboard.weekly,
    refreshing,
    onRefresh,
  };
}
