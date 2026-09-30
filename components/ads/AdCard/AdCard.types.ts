import type { AdPlacement, LiveAd } from "@/lib/ads";

export interface AdCardProps {
  ad: LiveAd;
  placement: AdPlacement;
  width: number;
  height: number;
  /** Listing photos for a text ad's polaroid art. */
  imageUris?: string[];
  /** Null when the ad goes nowhere — it renders without a press state. */
  onPress: (() => void) | null;
  /**
   * Whether the card is the one on screen (the carousel's current page).
   * A view is counted once it has stayed visible for a second.
   */
  visible: boolean;
}
