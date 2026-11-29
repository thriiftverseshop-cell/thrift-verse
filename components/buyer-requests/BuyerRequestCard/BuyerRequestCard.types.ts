import type { BuyerRequest } from "@/lib/buyer-requests";

export interface BuyerRequestCardProps {
  request: BuyerRequest;
  onPress: () => void;
}
