import { PayoutDetailScreen } from "@/components/seller-earnings";
import { useLocalSearchParams } from "expo-router";

/**
 * One withdrawal request, opened from store Earnings and All transactions.
 * It's the same payment_requests row the closet opens at /earnings/payout/[id],
 * so both show the one redesigned screen (components/seller-earnings).
 */
export default function PaymentRequestRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PayoutDetailScreen id={id} />;
}
