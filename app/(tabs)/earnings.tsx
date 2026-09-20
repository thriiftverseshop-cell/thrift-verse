import { EarningsScreen } from "@/components/seller-earnings";
import { StoreEarningsScreen } from "@/components/store-earnings";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useTabBack } from "@/hooks/useTabBack";

/**
 * Earnings, in both layouts: the Flow 01 hub (Overview · Sales · Payouts) for
 * closets, and the store's Earnings in Seller view (components/store-earnings).
 * Neither bar shows it — it opens full-screen with a back button, from Home,
 * Profile and Settings (lib/tab-routes → barlessRoutes).
 */
export default function EarningsRoute() {
  const isClosetLayout = useIsClosetLayout();
  const goBack = useTabBack();
  if (isClosetLayout) return <EarningsScreen />;
  return <StoreEarningsScreen onBack={goBack} />;
}
