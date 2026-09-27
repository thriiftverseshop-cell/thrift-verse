import type { LiveAd } from "@/lib/ads";
import type { FreeDeliveryCampaign } from "@/lib/database-helpers";

export interface HomePromoBannerProps {
  /** Running free-delivery campaign, or null when none is live. */
  campaign: FreeDeliveryCampaign | null;
  /** Thrift Coin balance; null for guests. */
  coins: number | null;
  /** Live admin ads for the home carousel, shown before the built-in slides. */
  ads: LiveAd[];
  /** Up to two product photos for the polaroid art. */
  imageUris: string[];
  onShop: () => void;
  onCoins: () => void;
  /** Tap handler for an ad, or null when the ad goes nowhere. */
  adPress: (ad: LiveAd) => (() => void) | null;
}
