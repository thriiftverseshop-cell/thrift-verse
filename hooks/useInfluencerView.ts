import { useIsClosetLayout, useIsInfluencer } from "@/hooks/useIsClosetLayout";
import { useOpenTab } from "@/hooks/useOpenTab";
import { setHomeMode, type HomeMode } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { useCallback } from "react";

/**
 * Buyer view / Seller view for influencers. Buyer view is the closet layout,
 * Seller view the store layout; the choice is saved per account (ui.homeMode)
 * and kept by useHomeModeDefault. Switching lands on Home, because the two
 * layouts register different tabs.
 */
export function useInfluencerView() {
  const dispatch = useAppDispatch();
  const openTab = useOpenTab();
  const isInfluencer = useIsInfluencer();
  const view: HomeMode = useIsClosetLayout() ? "buyer" : "seller";

  const switchTo = useCallback(
    (next: HomeMode) => {
      if (!isInfluencer || next === view) return;
      void dispatch(setHomeMode(next));
      openTab("/(tabs)/home");
    },
    [dispatch, isInfluencer, openTab, view],
  );

  return { isInfluencer, view, switchTo };
}
