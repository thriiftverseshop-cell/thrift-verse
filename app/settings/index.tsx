import { ClosetSettings } from "@/components/closet-settings";
import { StoreSettings } from "@/components/store-settings";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/** Settings: the Flow 01 closet settings in the closet layout, the store settings for stores in Seller view. */
export default function SettingsRoute() {
  const isClosetLayout = useIsClosetLayout();
  return isClosetLayout ? <ClosetSettings /> : <StoreSettings />;
}
