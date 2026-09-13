import { useAuth } from "@/contexts/AuthContext";
import { useAppSelector } from "@/store/hooks";

/**
 * Which bottom-tab set this account gets. "store" seller_type → the store bar;
 * everyone else — "closet", guests, and accounts with no seller_type yet —
 * gets the Closet bar, matching applyDefaultFromSellerType's
 * "empty/null → buyer marketplace" rule. Deliberately ignores the Home
 * buyer/seller view toggle: the tab set is an account property.
 */
export function useIsClosetAccount(): boolean {
  const { isGuest } = useAuth();
  const sellerType = useAppSelector((state) => state.profile.profile?.seller_type);
  return isGuest || sellerType !== "store";
}
