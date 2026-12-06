import { BuyerRequestForm } from "@/components/buyer-requests";
import { asRequestSource } from "@/lib/buyer-requests";
import { useLocalSearchParams } from "expo-router";

/**
 * "Make a request" — opened from Explore, Home and the Looking for? board.
 * `q` starts the title (what they searched for), `category` preselects one,
 * `source` records where it came from.
 */
export default function NewBuyerRequestRoute() {
  const { q, category, source } = useLocalSearchParams<{ q?: string; category?: string; source?: string }>();
  return <BuyerRequestForm query={q ?? ""} category={category ?? ""} source={asRequestSource(source)} />;
}
