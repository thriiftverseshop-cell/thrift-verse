import { useAuth } from "@/contexts/AuthContext";
import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import { useLiveAds } from "@/hooks/useLiveAds";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { useRefresh } from "@/hooks/useRefresh";
import { useShoppingPreferences } from "@/hooks/useShoppingPreferences";
import {
  buildHomeSections,
  fetchHasOrderInTransit,
  fetchHomeProducts,
  fetchPickedProducts,
  productImageUri,
  toHomeReels,
} from "@/lib/home-feed";
import { fetchReels } from "@/lib/reels";
import { revenueOf } from "@/lib/seller-earnings";
import { effectivePicks, hasPicks, picksKey as keyOfPicks, picksShortLabel, type ShoppingPicks } from "@/lib/shopping-preferences";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import type { ProductWithStore } from "@/lib/types/database";
import type { HomeReel } from "@/lib/home-feed";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

/**
 * Everything the buyer Home renders: the viewer, their coin balance and
 * order/notification status, the running campaign, and the product sections.
 */
export function useBuyerHomeData() {
  const dispatch = useAppDispatch();
  const { user, isGuest } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const { campaign } = useFreeDeliveryCampaign();
  const { ads, refresh: refreshAds } = useLiveAds("home_hero");
  const shopping = useShoppingPreferences();
  const { completion } = useProfileCompletion();
  const isStoreAccount = useIsStoreAccount();

  const [products, setProducts] = useState<ProductWithStore[]>([]);
  const [reels, setReels] = useState<HomeReel[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasOrderInTransit, setHasOrderInTransit] = useState(false);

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

  // The order dot and coin balance change elsewhere (checkout, top-up), so
  // refresh them whenever Home comes back into view.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchHasOrderInTransit(userEmail).then((inTransit) => {
        if (active) setHasOrderInTransit(inTransit);
      });
      if (userId) dispatch(fetchUserProfile(userId));
      return () => {
        active = false;
      };
    }, [userEmail, userId, dispatch]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      const [list, inTransit, reelList, matches] = await Promise.all([
        fetchHomeProducts(userId),
        fetchHasOrderInTransit(userEmail),
        fetchReels({ scope: "for_you", limit: 6 }),
        picksKey ? fetchPickedProducts(JSON.parse(picksKey) as ShoppingPicks, userId) : null,
        userId ? dispatch(fetchUserProfile(userId)) : null,
        refreshAds(),
      ]);
      if (list) setProducts(list);
      setHasOrderInTransit(inTransit);
      if (reelList) setReels(toHomeReels(reelList));
      if (matches) setPickedMatches(matches);
    }, [userId, userEmail, picksKey, dispatch, refreshAds]),
  );

  const picks = effectivePicks(shopping.preferences);
  const activePicks = hasPicks(picks);
  const sections = buildHomeSections(products, picks, activePicks ? pickedMatches : []);
  const revenue = revenueOf(profile?.revenue);
  const everEarned = revenue.pendingAmount + revenue.confirmedAmount + revenue.withdrawnAmount > 0;

  return {
    firstName: (profile?.name || "there").split(" ")[0],
    avatarUrl: profile?.profile_image ? getProfileImageUrl(profile.profile_image) : null,
    /** 0–1; null for guests and until the profile loads. */
    profileCompletion: completion?.progress ?? null,
    /** null for guests — they have no balance. */
    coins: isGuest || !user ? null : (profile?.thriftcoin ?? 0),
    /**
     * The seller's balance, for store accounts in Buyer view once a sale has
     * shipped. null for everyone else — closets see it on My Orders → Selling,
     * so Home stays a buying screen.
     */
    earnings:
      !isGuest && user && isStoreAccount && everEarned
        ? { available: revenue.confirmedAmount, pending: revenue.pendingAmount }
        : null,
    /** Shown beside "Trending near you" when the profile has one. */
    district: profile?.seller_data?.district?.trim() || null,
    hasOrderInTransit,
    hasUnreadNotifications: unreadCount > 0,
    campaign,
    /** Live admin ads for the promo carousel, before the built-in slides. */
    ads,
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
    /** Photos for the promo banner's polaroid frames. */
    promoImageUris: sections.freshDrops
      .slice(0, 2)
      .map(productImageUri)
      .filter((uri): uri is string => Boolean(uri)),
    loading,
    isEmpty: !loading && products.length === 0,
    refreshing,
    onRefresh,
  };
}
