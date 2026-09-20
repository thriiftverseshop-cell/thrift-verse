import { BuyerHome } from "@/components/buyer-home";
import { StoreHome } from "@/components/store-home";
import { useHomeModeDefault } from "@/hooks/useHomeModeDefault";
import { useHomeTour } from "@/hooks/useHomeTour";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/**
 * Home tab. The closet layout (closet accounts, guests, stores in Buyer view)
 * gets the buyer Home (Flow 01 design); stores in Seller view get the store
 * Home. Everything else lives in those two components and their hooks.
 */
export default function HomeScreen() {
  const isClosetLayout = useIsClosetLayout();
  const tourRefs = useHomeTour();
  useHomeModeDefault();

  return isClosetLayout ? <BuyerHome {...tourRefs} /> : <StoreHome {...tourRefs} />;
}
