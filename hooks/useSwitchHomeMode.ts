import { setHomeMode, type HomeMode } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { useRouter } from "expo-router";
import { useCallback } from "react";

/**
 * Flips a store account between Buyer view and Seller view. The whole layout
 * follows the view (useIsClosetLayout), so the switch lands on Home — the one
 * tab both layouts share — rather than leaving the user on a tab or stacked
 * screen that just changed design underneath them.
 */
export function useSwitchHomeMode() {
  const router = useRouter();
  const dispatch = useAppDispatch();

  return useCallback(
    (mode: HomeMode) => {
      dispatch(setHomeMode(mode));
      if (router.canDismiss()) router.dismissAll();
      router.navigate("/(tabs)/home" as never);
    },
    [dispatch, router],
  );
}
