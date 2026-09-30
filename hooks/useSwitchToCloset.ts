import { switchStoreToCloset } from "@/lib/open-store";
import { fetchUserProfile, setHomeMode } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useCallback, useState } from "react";

/**
 * "I'm not really a store" — turns a store account into a closet, from the
 * confirm screen or from Store Settings once setup is done. Only seller_type
 * changes (see switchStoreToCloset): listings, orders, followers and payout
 * details all stay, and the closet layout takes over via useIsClosetLayout.
 *
 * Owns the confirm sheet's open state too, so both callers render the same
 * SwitchToClosetSheet with no wiring of their own. `leave` runs once the
 * account is a closet: the confirm screen has nothing underneath and
 * replaces; Settings is pushed over the tabs and dismisses down to them.
 */
export function useSwitchToCloset(leave: () => void) {
  const dispatch = useAppDispatch();
  const profileId = useAppSelector((state) => state.profile.profile?.id);

  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openSheet = useCallback(() => {
    setError(null);
    setOpen(true);
  }, []);

  // Never mid-write: closing would hide the only place the result shows.
  const closeSheet = useCallback(() => {
    if (!switching) setOpen(false);
  }, [switching]);

  const confirm = useCallback(async () => {
    if (!profileId || switching) return;
    setSwitching(true);
    setError(null);

    const result = await switchStoreToCloset(profileId);
    if (!result.success) {
      setError(result.error ?? null);
      setSwitching(false);
      return;
    }
    await dispatch(fetchUserProfile(profileId));
    // The closet layout follows seller_type on its own; this just stops a
    // stale "seller" preference from outliving the store.
    dispatch(setHomeMode("buyer"));

    setOpen(false);
    setSwitching(false);
    leave();
  }, [dispatch, leave, profileId, switching]);

  return { open, openSheet, closeSheet, confirm, switching, error };
}
