import { useAuth } from "@/contexts/AuthContext";
import { useLiveAds } from "@/hooks/useLiveAds";
import { useRefresh } from "@/hooks/useRefresh";
import { fetchHomeProducts } from "@/lib/home-feed";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { revenueOf } from "@/lib/seller-earnings";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { oldestWait, shipTasks, toShipCount } from "@/components/store-home/homeModels";
import { fetchStoreOrders, type StoreOrder, weeklySales } from "@/lib/store-orders";
import type { ProductWithStore } from "@/lib/types/database";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";

const RECENT_ORDERS = 3;
const MARKETPLACE_PREVIEW = 4;

interface Loaded<T> {
  userId: string;
  items: T[];
  failed: boolean;
}

/**
 * Everything the store Home shows: the owner and their storefront, revenue,
 * this week's sales, the latest orders and a peek at the marketplace. Orders
 * and the balance reload whenever Home comes back into focus; the marketplace
 * peek loads once and on pull-to-refresh.
 */
export function useStoreHome() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const userId = user?.id;
  const profile = useAppSelector((state) => state.profile.profile);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  const uiHydrated = useAppSelector((state) => state.ui.hydrated);
  const [orders, setOrders] = useState<Loaded<StoreOrder> | null>(null);
  const [market, setMarket] = useState<Loaded<ProductWithStore> | null>(null);

  // Only once the view is known and it's Seller view — nothing loads (or
  // flashes) before the store's seller_type has set it.
  const canLoad = Boolean(userId) && uiHydrated && homeMode === "seller";

  const loadOrders = useCallback(async () => {
    if (!userId || !canLoad) return;
    dispatch(fetchUserProfile(userId));
    const list = await fetchStoreOrders(userId);
    setOrders((prev) => ({
      userId,
      // A failed reload keeps what's on screen.
      items: list ?? (prev?.userId === userId ? prev.items : []),
      failed: list === null,
    }));
  }, [userId, canLoad, dispatch]);

  const loadMarket = useCallback(async () => {
    if (!userId || !canLoad) return;
    const list = await fetchHomeProducts(userId);
    setMarket({ userId, items: (list ?? []).slice(0, MARKETPLACE_PREVIEW), failed: list === null });
  }, [userId, canLoad]);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders]),
  );

  // State is only set when the request resolves (and the effect is still live).
  useEffect(() => {
    if (!userId || !canLoad) return;
    let active = true;
    fetchHomeProducts(userId).then((list) => {
      if (active) setMarket({ userId, items: (list ?? []).slice(0, MARKETPLACE_PREVIEW), failed: list === null });
    });
    return () => {
      active = false;
    };
  }, [userId, canLoad]);

  // Store Home shows no ads, only a running campaign's banner: stores can
  // enter campaigns too (migration 057). The admin's Home banner is reused,
  // so turning it off in the admin hides it here as well.
  const { ads, refresh: refreshAds } = useLiveAds("home_hero");
  const campaignAd = ads.find((ad) => ad.destination.type === "campaign") ?? null;

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await Promise.all([loadOrders(), loadMarket(), refreshAds()]);
    }, [loadOrders, loadMarket, refreshAds]),
  );

  const currentOrders = orders?.userId === userId ? orders : null;
  const currentMarket = market?.userId === userId ? market : null;
  const orderList = currentOrders?.items;
  const weekly = useMemo(() => weeklySales(orderList ?? []), [orderList]);
  const username = profile?.store_username ?? null;
  const sellingReady = isSellerOnboardingComplete(profile);

  return {
    /** false until the persisted buyer/seller view is known. */
    isViewReady: uiHydrated && Boolean(homeMode),
    firstName: (profile?.name || "there").split(" ")[0],
    storeName: profile?.name || username || "",
    handle: username,
    avatarUrl: profile?.profile_image ? getProfileImageUrl(profile.profile_image) : null,
    hasUnreadNotifications: unreadCount > 0,
    /** Seller details are still missing — Home leads with the setup callout. */
    needsSetup: !sellingReady,
    /** The public store link, once selling is set up. */
    storefront: username && sellingReady ? { username, name: profile?.name || username } : null,
    revenue: revenueOf(profile?.revenue),
    recentOrders: (orderList ?? []).slice(0, RECENT_ORDERS),
    ordersLoading: currentOrders === null,
    ordersFailed: currentOrders?.failed ?? false,
    weekly,
    /** The work waiting on the seller: named orders, and the count beside them. */
    today: shipTasks(orderList ?? []),
    toShip: toShipCount(orderList ?? []),
    oldestWait: oldestWait(orderList ?? []),
    marketplace: currentMarket?.items ?? [],
    marketplaceLoading: currentMarket === null,
    /** The live or coming-soon campaign's banner, or null when none is running. */
    campaignAd,
    refreshing,
    onRefresh,
  };
}
