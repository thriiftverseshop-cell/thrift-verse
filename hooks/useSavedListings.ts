import { useAuth } from "@/contexts/AuthContext";
import { fetchSavedProducts } from "@/lib/saved-products";
import type { ProductWithStore } from "@/lib/types/database";
import { useCallback, useEffect, useState } from "react";

interface Loaded {
  userId: string;
  products: ProductWithStore[];
}

/**
 * The profile Saved tab's listings. Unsaving hides a card straight away (no
 * refetch); a heart added on another screen brings the list back in fresh.
 * `savedIds` and `idsReady` come from useSavedProducts; nothing loads until
 * `enabled` (the tab is open).
 */
export function useSavedListings(savedIds: string[], idsReady: boolean, enabled: boolean) {
  const { user } = useAuth();
  const userId = user?.id;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const known = loaded && loaded.userId === userId ? loaded.products : null;
  // Changes only when a saved id isn't on screen yet — the cue to refetch.
  const unseen = known ? savedIds.filter((id) => !known.some((p) => p.id === id)).join(",") : "";

  useEffect(() => {
    if (!userId || !enabled) return;
    let active = true;
    fetchSavedProducts(userId).then((products) => {
      if (active) setLoaded({ userId, products: products ?? [] });
    });
    return () => {
      active = false;
    };
  }, [userId, unseen, enabled]);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setRefreshing(true);
    const products = await fetchSavedProducts(userId);
    if (products) setLoaded({ userId, products });
    setRefreshing(false);
  }, [userId]);

  return {
    products: known && idsReady ? known.filter((p) => savedIds.includes(p.id)) : [],
    loading: !known || !idsReady,
    refreshing,
    refresh,
  };
}
