import { applyDefaultFromSellerType } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useEffect } from "react";

/**
 * Derives the buyer/seller view from seller_type once the profile loads:
 * closet → buyer, store → seller. Stores can't switch views, so this wins over
 * any view saved before that rule. Screens (Orders, the store dashboard) read
 * the same homeMode, so this runs for every account.
 *
 * Influencers (migration 080) may switch, so a view they picked themselves is
 * kept. If the admin revokes them, the default takes over again.
 */
export function useHomeModeDefault() {
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const uiHydrated = useAppSelector((state) => state.ui.hydrated);
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  const userOverride = useAppSelector((state) => state.ui.userOverride);

  useEffect(() => {
    if (!uiHydrated || !profile) return;
    if (profile.is_influencer === true && userOverride && homeMode) return;
    dispatch(applyDefaultFromSellerType(profile.seller_type));
  }, [uiHydrated, homeMode, userOverride, profile, dispatch]);
}
