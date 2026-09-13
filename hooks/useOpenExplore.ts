import { useRouter } from "expo-router";
import { useCallback } from "react";
import { useIsClosetAccount } from "./useIsClosetAccount";

/**
 * Opens the marketplace Explore screen for the current account type.
 * Closet accounts have Explore as a bottom tab (app/(tabs)/explore.tsx);
 * store accounts don't, so they get the pushed stack screen (app/browse.tsx)
 * with a back button.
 *
 * `openedAt` makes every open unique: the Explore tab stays mounted, so it
 * keys its content on this param to start fresh (filter, search, sub-tab) the
 * way a newly pushed screen did — even when reopening the same category.
 */
export function useOpenExplore() {
  const router = useRouter();
  const isClosetAccount = useIsClosetAccount();

  return useCallback(
    (category?: string) => {
      const path = isClosetAccount ? "/explore" : "/browse";
      let href = `${path}?openedAt=${Date.now()}`;
      if (category) href += `&category=${encodeURIComponent(category)}`;
      router.push(href as never);
    },
    [isClosetAccount, router],
  );
}
