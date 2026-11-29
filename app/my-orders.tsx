import { MyOrdersScreen } from "@/components/my-orders";
import { useLocalSearchParams } from "expo-router";

/** My Orders — `?tab=selling` or `?tab=offers` opens on that tab. */
export default function MyOrdersRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <MyOrdersScreen initialTab={tab === "selling" || tab === "offers" ? tab : "buying"} />;
}
