import { MyOrdersScreen } from "@/components/my-orders";
import { useLocalSearchParams } from "expo-router";

/** My Orders — `?tab=selling` opens on the Selling tab. */
export default function MyOrdersRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <MyOrdersScreen initialTab={tab === "selling" ? "selling" : "buying"} />;
}
