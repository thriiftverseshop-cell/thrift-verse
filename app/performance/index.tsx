import { PerformanceScreen } from "@/components/seller-performance";
import { StorePerformance } from "@/components/store-performance";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";

/** Performance: the Flow 01 screen in the closet layout, the store version for stores in Seller view. */
export default function PerformanceRoute() {
  const isClosetLayout = useIsClosetLayout();
  return isClosetLayout ? <PerformanceScreen /> : <StorePerformance />;
}
