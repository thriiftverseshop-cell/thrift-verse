import { applyDefaultFromSellerType } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useEffect } from "react";

/**
 * Until the user picks a buyer/seller view themselves, derive it from their
 * seller_type once the profile loads: closet → buyer, store → seller. Other
 * screens (Orders) read the same homeMode, so this runs for every account.
 */
export function useHomeModeDefault() {
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const uiHydrated = useAppSelector((state) => state.ui.hydrated);
  const userOverride = useAppSelector((state) => state.ui.userOverride);

  useEffect(() => {
    if (!uiHydrated || userOverride || !profile) return;
    dispatch(applyDefaultFromSellerType(profile.seller_type));
  }, [uiHydrated, userOverride, profile, dispatch]);
}
