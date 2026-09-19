import { PayoutDetailScreen } from "@/components/seller-earnings";
import { useLocalSearchParams } from "expo-router";

/** One withdrawal request — the screen lives in components/seller-earnings. */
export default function PayoutRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PayoutDetailScreen id={id} />;
}
