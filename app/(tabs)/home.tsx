import { BuyerHome } from "@/components/buyer-home";
import { CampaignPopup } from "@/components/campaign";
import { StoreHome } from "@/components/store-home";
import { useHomeTour } from "@/hooks/useHomeTour";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/**
 * Home tab. The closet layout (closet accounts and guests) gets the buyer Home
 * (Flow 01 design); store accounts get the store Home. Everything else lives in those two components and their hooks.
 */
export default function HomeScreen() {
  const isClosetLayout = useIsClosetLayout();
  const tourRefs = useHomeTour(isClosetLayout);

  return (
    <>
      {isClosetLayout ? <BuyerHome {...tourRefs} /> : <StoreHome {...tourRefs} />}
      <CampaignPopup />
    </>
  );
}
