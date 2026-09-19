import { StoreEarningsScreen } from "@/components/earnings";
import { EarningsScreen } from "@/components/seller-earnings";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/**
 * Earnings: the Flow 01 hub (Overview · Sales · Payouts) in the closet layout —
 * opened full-screen, without the tab bar — and the existing "Cash" tab for
 * stores in Seller view.
 */
export default function EarningsRoute() {
  const isClosetLayout = useIsClosetLayout();
  return isClosetLayout ? <EarningsScreen /> : <StoreEarningsScreen />;
}
