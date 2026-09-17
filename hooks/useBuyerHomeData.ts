import { useAuth } from "@/contexts/AuthContext";
import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { useRefresh } from "@/hooks/useRefresh";
import { useSizePreference } from "@/hooks/useSizePreference";
import {
  buildHomeSections,
  buildReelPreviews,
  fetchHasOrderInTransit,
  fetchHomeProducts,
  productImageUri,
} from "@/lib/home-feed";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import type { ProductWithStore } from "@/lib/types/database";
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
  const { size, setSize } = useSizePreference();

  const [products, setProducts] = useState<ProductWithStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasOrderInTransit, setHasOrderInTransit] = useState(false);

  const userId = user?.id;
  const userEmail = user?.email;

  // State is only set when a request resolves (and the effect is still live),
  // never synchronously inside the effect body.
  useEffect(() => {
    let active = true;
    fetchHomeProducts(userId).then((list) => {
      if (!active) return;
      if (list) setProducts(list);
      setLoading(false);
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
      const [list, inTransit] = await Promise.all([
        fetchHomeProducts(userId),
        fetchHasOrderInTransit(userEmail),
        userId ? dispatch(fetchUserProfile(userId)) : null,
      ]);
      if (list) setProducts(list);
      setHasOrderInTransit(inTransit);
    }, [userId, userEmail, dispatch]),
  );

  const sections = buildHomeSections(products, size);

  return {
    firstName: (profile?.name || "there").split(" ")[0],
    avatarUrl: profile?.profile_image ? getProfileImageUrl(profile.profile_image) : null,
    /** null for guests — they have no balance. */
    coins: isGuest || !user ? null : (profile?.thriftcoin ?? 0),
    /** Shown beside "Trending near you" when the profile has one. */
    district: profile?.seller_data?.district?.trim() || null,
    hasOrderInTransit,
    hasUnreadNotifications: unreadCount > 0,
    campaign,
    sections,
    /** Buyer's clothing size for "Picked for you" (null until they pick one). */
    size,
    setSize,
    reels: buildReelPreviews(products),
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
