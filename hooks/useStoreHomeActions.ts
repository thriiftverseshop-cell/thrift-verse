import { useOpenExplore } from "@/hooks/useOpenExplore";
import { usePosterPress } from "@/hooks/usePosterPress";
import type { StoreOrder } from "@/lib/store-orders";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";

/** Where each store Home control goes. Tabs are navigated to, detail screens pushed. */
export function useStoreHomeActions() {
  const router = useRouter();
  const openExplore = useOpenExplore();
  // The poster carousel: counts the tap and opens the link, as on buyer Home.
  const posterPress = usePosterPress("store_home");

  return {
    posterPress,
    openNotifications: () => router.push("/notifications" as never),
    openExplore: () => openExplore(),
    openSellerSetup: () => router.push("/(auth)/signup-step4?mode=seller-setup" as never),
    openEarnings: () => router.navigate("/(tabs)/earnings" as never),
    openPerformance: () => router.push("/performance" as never),
    openOrders: () => router.navigate("/(tabs)/orders" as never),
    openOrder: (order: StoreOrder) => router.push(`/order/${order.id}` as never),
    openOrderById: (orderId: string) => router.push(`/order/${orderId}` as never),
    openProduct: (product: ProductWithStore) => router.push(`/product/${product.id}` as never),
  };
}
