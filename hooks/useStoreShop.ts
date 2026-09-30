import {
  shopProducts,
  shopStatusCounts,
  type ShopSegment,
  type ShopStatus,
} from "@/components/store-shop/shopModels";
import { useAuth } from "@/contexts/AuthContext";
import { useMyReels } from "@/hooks/useMyReels";
import { getProductsByStoreId } from "@/lib/database-helpers";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import type { Product } from "@/lib/types/database";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";

interface Loaded {
  userId: string;
  products: Product[];
  failed: boolean;
}

/**
 * My Shop (Seller view): everything the store publishes. Products come from
 * the same query the Profile used to run; reels come from useMyReels, and are
 * only loaded while that segment is open so a products-only seller never pays
 * for them.
 *
 * Reloads on focus, so an item listed or a reel posted through the bar's "+"
 * is on screen by the time you land back here.
 */
export function useStoreShop() {
  const { user } = useAuth();
  const userId = user?.id;
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  const [segment, setSegment] = useState<ShopSegment>("products");
  const [status, setStatus] = useState<ShopStatus>("all");
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const reels = useMyReels(reelsEnabled && segment === "reels");

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const result = await getProductsByStoreId({ storeId: userId, limit: 1000 });
      setLoaded({ userId, products: result.data ?? [], failed: false });
    } catch {
      // A failed reload keeps what's on screen rather than blanking the shelf.
      setLoaded((prev) => ({
        userId,
        products: prev?.userId === userId ? prev.products : [],
        failed: true,
      }));
    }
  }, [userId]);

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
  const all = useMemo(() => current?.products ?? [], [current]);
  const counts = useMemo(() => shopStatusCounts(all), [all]);
  const visible = useMemo(() => shopProducts(all, status, query), [all, status, query]);

  // Reels are lazy, so the segment shows its own count only once it has one.
  const reelCount = reels.loading ? 0 : reels.reels.length;

  return {
    segment,
    setSegment,
    reelsEnabled,
    status,
    setStatus,
    query,
    setQuery,
    /** Products under the chosen chip and search. */
    products: visible,
    counts,
    productCount: all.length,
    hasAnyProduct: all.length > 0,
    reelCount,
    loading: current === null,
    failed: current?.failed ?? false,
    refreshing,
    refresh,
  };
}
