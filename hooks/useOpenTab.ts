import { useRouter } from "expo-router";
import { useCallback } from "react";

/**
 * Goes to a tab route ("/(tabs)/earnings") from anywhere. From a pushed screen
 * (Settings, a reel) it dismisses back to the tabs already underneath instead
 * of pushing a second tab navigator on top; from inside the tabs it just
 * navigates.
 */
export function useOpenTab() {
  const router = useRouter();
  return useCallback(
    (href: string) => {
      if (router.canDismiss()) router.dismissTo(href as never);
      else router.navigate(href as never);
    },
    [router],
  );
}
