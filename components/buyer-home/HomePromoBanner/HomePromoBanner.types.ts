import type { FreeDeliveryCampaign } from "@/lib/database-helpers";

export interface HomePromoBannerProps {
  /** Running free-delivery campaign, or null when none is live. */
  campaign: FreeDeliveryCampaign | null;
  /** Thrift Coin balance; null for guests. */
  coins: number | null;
  /** Up to two product photos for the polaroid art. */
  imageUris: string[];
  onShop: () => void;
  onCoins: () => void;
}
