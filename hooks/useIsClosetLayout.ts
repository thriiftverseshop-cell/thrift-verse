import { useAuth } from "@/contexts/AuthContext";
import { useAppSelector } from "@/store/hooks";

/** Signed-in store accounts — they always get the store (Seller view) screens. */
export function useIsStoreAccount(): boolean {
  const { isGuest } = useAuth();
  const sellerType = useAppSelector((state) => state.profile.profile?.seller_type);
  return !isGuest && sellerType === "store";
}

/**
 * Which design the app renders: the Flow 01 closet layout (tab bar, Home,
 * Profile, Settings…) or the store screens. Closet accounts, guests and
 * accounts with no seller_type yet get Flow 01; store accounts always keep the
 * store screens. There is no Buyer view for stores any more — the closest they
 * get is their own public profile (/store/[id]), the page buyers see.
 */
export function useIsClosetLayout(): boolean {
  const { isGuest } = useAuth();
  const isStoreAccount = useIsStoreAccount();
  return isGuest || !isStoreAccount;
}
