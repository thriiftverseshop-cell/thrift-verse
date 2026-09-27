import { picksToParams, type ShoppingPicks } from "@/lib/shopping-preferences";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { useIsClosetLayout } from "./useIsClosetLayout";

/**
 * Opens the marketplace Explore screen for the current layout.
 * The closet layout has Explore as a bottom tab (app/(tabs)/explore.tsx);
 * stores in Seller view don't, so they get the pushed stack screen (app/browse.tsx)
 * with a back button.
 *
 * `openedAt` makes every open unique: the Explore tab stays mounted, so it
 * keys its content on this param to start fresh (filter, search, sub-tab) the
 * way a newly pushed screen did — even when reopening the same category.
 *
 * `picks` ("Picked for you › See all") opens it filtered to the buyer's
 * categories and sizes, as chips they can remove.
 */
export function useOpenExplore() {
  const router = useRouter();
  const isClosetLayout = useIsClosetLayout();

  return useCallback(
    (category?: string, picks?: ShoppingPicks) => {
      const path = isClosetLayout ? "/explore" : "/browse";
      let href = `${path}?openedAt=${Date.now()}`;
      if (category) href += `&category=${encodeURIComponent(category)}`;
      if (picks) {
        for (const [key, value] of Object.entries(picksToParams(picks))) href += `&${key}=${encodeURIComponent(value)}`;
      }
      router.push(href as never);
    },
    [isClosetLayout, router],
  );
}
