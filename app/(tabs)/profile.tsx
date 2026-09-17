import { ClosetProfile } from "@/components/closet-profile";
import { StoreProfileScreen } from "@/components/store-profile";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/**
 * Profile tab: the Flow 01 closet profile in the closet layout (closet
 * accounts, guests, stores in Buyer view), the existing store profile for
 * stores in Seller view.
 */
export default function ProfileTab() {
  const isClosetLayout = useIsClosetLayout();
  return isClosetLayout ? <ClosetProfile /> : <StoreProfileScreen />;
}
