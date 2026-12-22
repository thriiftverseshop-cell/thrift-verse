import { useAuth } from "@/contexts/AuthContext";
import { usePosters } from "@/hooks/usePosters";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { useRefresh } from "@/hooks/useRefresh";
import { useShoppingPreferences } from "@/hooks/useShoppingPreferences";
import {
  buildHomeSections,
  fetchHomeProducts,
  fetchOrdersBadge,
  fetchPickedProducts,
  NO_ORDERS_BADGE,
  type HomeReel,
  type OrdersBadge,
  toHomeReels,
} from "@/lib/home-feed";
import { fetchReels } from "@/lib/reels";
import { effectivePicks, hasPicks, picksKey as keyOfPicks, picksShortLabel, type ShoppingPicks } from "@/lib/shopping-preferences";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import type { ProductWithStore } from "@/lib/types/database";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Everything the buyer Home renders: the viewer, their coin balance and
 * order/notification status, the poster carousel, and the product sections.
 */
export function useBuyerHomeData() {
  const dispatch = useAppDispatch();
  const { user, isGuest } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const { posters, refresh: refreshPosters } = usePosters("app_home");
  const shopping = useShoppingPreferences();
  const { completion } = useProfileCompletion();

  const [products, setProducts] = useState<ProductWithStore[]>([]);
  const [reels, setReels] = useState<HomeReel[]>([]);
  const [loading, setLoading] = useState(true);
  const [ordersBadge, setOrdersBadge] = useState<OrdersBadge>(NO_ORDERS_BADGE);

  const userId = user?.id;
  const userEmail = user?.email;

  // Picked for you's own request. Keyed on the picks' content, not the
  // object, so a profile refresh with the same picks doesn't refetch.
  const picksKey = keyOfPicks(shopping.preferences);
  const [pickedMatches, setPickedMatches] = useState<ProductWithStore[]>([]);

  useEffect(() => {
    if (!picksKey) return;
    let active = true;
    fetchPickedProducts(JSON.parse(picksKey) as ShoppingPicks, userId).then((list) => {
      if (active && list) setPickedMatches(list);
    });
    return () => {
      active = false;
    };
  }, [picksKey, userId]);

  // State is only set when a request resolves (and the effect is still live),
  // never synchronously inside the effect body.
  useEffect(() => {
    let active = true;
    fetchHomeProducts(userId).then((list) => {
      if (!active) return;
      if (list) setProducts(list);
      setLoading(false);
    });
    // The rail is its own request: reels are a separate table, and Home
    // shouldn't wait on them to draw its listings.
    fetchReels({ scope: "for_you", limit: 6 }).then((list) => {
      if (active && list) setReels(toHomeReels(list));
    });
    return () => {
      active = false;
    };
  }, [userId]);

  // The order count and coin balance change elsewhere (checkout, top-up), so
  // refresh them whenever Home comes back into view.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchOrdersBadge(userId, userEmail).then((badge) => {
        if (active) setOrdersBadge(badge);
      });
      if (userId) dispatch(fetchUserProfile(userId));
      return () => {
        active = false;
      };
    }, [userEmail, userId, dispatch]),
  );

  // A new sale arrives as a notification (live, via NotificationSync), so
  // recount the bag whenever the unread number goes up while Home is open.
  const lastUnread = useRef(unreadCount);
  useEffect(() => {
    const grew = unreadCount > lastUnread.current;
    lastUnread.current = unreadCount;
    if (!grew) return;
    let active = true;
    fetchOrdersBadge(userId, userEmail).then((badge) => {
      if (active) setOrdersBadge(badge);
    });
    return () => {
      active = false;
    };
  }, [unreadCount, userId, userEmail]);

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      const [list, badge, reelList, matches] = await Promise.all([
        fetchHomeProducts(userId),
        fetchOrdersBadge(userId, userEmail),
        fetchReels({ scope: "for_you", limit: 6 }),
        picksKey ? fetchPickedProducts(JSON.parse(picksKey) as ShoppingPicks, userId) : null,
        userId ? dispatch(fetchUserProfile(userId)) : null,
        refreshPosters(),
      ]);
      if (list) setProducts(list);
      setOrdersBadge(badge);
      if (reelList) setReels(toHomeReels(reelList));
      if (matches) setPickedMatches(matches);
    }, [userId, userEmail, picksKey, dispatch, refreshPosters]),
  );

  const picks = effectivePicks(shopping.preferences);
  const activePicks = hasPicks(picks);
  const sections = buildHomeSections(products, picks, activePicks ? pickedMatches : []);

  return {
    firstName: (profile?.name || "there").split(" ")[0],
    avatarUrl: profile?.profile_image ? getProfileImageUrl(profile.profile_image) : null,
    /** 0–1; null for guests and until the profile loads. */
    profileCompletion: completion?.progress ?? null,
    /** null for guests — they have no balance. */
    coins: isGuest || !user ? null : (profile?.thriftcoin ?? 0),
    /** Shown beside "Trending near you" when the profile has one. */
    district: profile?.seller_data?.district?.trim() || null,
    /** The bag's badge: purchases on their way + sales waiting to be sent. */
    ordersBadge,
    unreadNotifications: unreadCount,
    /** Live posters for the carousel (campaigns first); empty hides it. */
    posters,
    sections,
    userId,
    /** The buyer's picks for "Picked for you" — see lib/shopping-preferences.ts. */
    picks: {
      value: picks,
      /** They've picked something: "See all" opens Explore filtered to it. */
      active: activePicks,
      /** "Clothing · M" after the title; null with nothing picked. */
      label: picksShortLabel(picks),
      /** Signed in and never asked: open the picker once. */
      shouldAsk: shopping.needsAsking,
    },
    reels,
    loading,
    isEmpty: !loading && products.length === 0,
    refreshing,
    onRefresh,
  };
}
