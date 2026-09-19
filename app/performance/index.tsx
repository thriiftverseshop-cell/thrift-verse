import { StorePerformanceScreen } from "@/components/performance";
import { PerformanceScreen } from "@/components/seller-performance";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/** Performance: the Flow 01 screen in the closet layout, the existing one for stores in Seller view. */
export default function PerformanceRoute() {
  const isClosetLayout = useIsClosetLayout();
  return isClosetLayout ? <PerformanceScreen /> : <StorePerformanceScreen />;
}
