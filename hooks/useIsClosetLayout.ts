import { useAuth } from "@/contexts/AuthContext";
import { useAppSelector } from "@/store/hooks";

/** Signed-in store accounts — the only accounts with a Seller view to switch to. */
export function useIsStoreAccount(): boolean {
  const { isGuest } = useAuth();
  const sellerType = useAppSelector((state) => state.profile.profile?.seller_type);
  return !isGuest && sellerType === "store";
}

/**
 * Which design the app renders: the Flow 01 closet layout (tab bar, Home,
 * Profile, Settings…) or the older store screens. Closet accounts, guests,
 * accounts with no seller_type yet (applyDefaultFromSellerType's
 * "empty/null → buyer" rule) and store accounts in Buyer view all get Flow 01;
 * only a store account in Seller view keeps the store screens. A store whose
 * view isn't known yet (homeMode still null) stays on the store screens, its
 * default.
 */
export function useIsClosetLayout(): boolean {
  const { isGuest } = useAuth();
  const isStoreAccount = useIsStoreAccount();
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  return isGuest || !isStoreAccount || homeMode === "buyer";
}
