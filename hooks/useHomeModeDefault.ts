import { applyDefaultFromSellerType } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useEffect } from "react";

/**
 * Derives the buyer/seller view from seller_type once the profile loads:
 * closet → buyer, store → seller. Stores can't switch views, so this wins over
 * any view saved before that rule. Screens (Orders, the store dashboard) read
 * the same homeMode, so this runs for every account.
 */
export function useHomeModeDefault() {
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const uiHydrated = useAppSelector((state) => state.ui.hydrated);
  const homeMode = useAppSelector((state) => state.ui.homeMode);

  useEffect(() => {
    if (!uiHydrated || !profile) return;
    dispatch(applyDefaultFromSellerType(profile.seller_type));
  }, [uiHydrated, homeMode, profile, dispatch]);
}
