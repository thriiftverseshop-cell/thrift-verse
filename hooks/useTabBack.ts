import { useRouter } from "expo-router";
import { useCallback } from "react";

/**
 * Back for tab routes the closet layout opens without its tab bar (Add Product,
 * Earnings). The closet tabs keep a visit history, so this returns to the tab
 * the user came from; with nothing to go back to (e.g. landed there by
 * `router.replace`) it falls back to Home.
 */
export function useTabBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home" as never);
  }, [router]);
}
