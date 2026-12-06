import { BuyerRequestDetail } from "@/components/buyer-requests";
import { useLocalSearchParams } from "expo-router";

/** One buyer request, with the "Make an offer" flow. */
export default function BuyerRequestDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BuyerRequestDetail id={id} />;
}
