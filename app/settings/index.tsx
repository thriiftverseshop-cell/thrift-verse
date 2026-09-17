import { ClosetSettings } from "@/components/closet-settings";
import { StoreSettingsScreen } from "@/components/settings/StoreSettingsScreen";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/** Settings: the Flow 01 closet settings in the closet layout, the existing screen for stores in Seller view. */
export default function SettingsRoute() {
  const isClosetLayout = useIsClosetLayout();
  return isClosetLayout ? <ClosetSettings /> : <StoreSettingsScreen />;
}
