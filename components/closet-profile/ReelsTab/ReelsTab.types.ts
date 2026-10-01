import type { Reel } from "@/lib/types/reels";

export interface ReelsTabProps {
  reels: Reel[];
  loading: boolean;
  /**
   * Store accounts land on this profile in Buyer view but can't post (Flow 04
   * C5) — they get the dashboard pointer instead of the New reel bar.
   */
  canPost: boolean;
  /** True when the closet has no active listing to tag (Flow 04 R2). */
  hasListings: boolean;
  /**
   * The dashed "New reel" bar above the grid. The closet profile turns it off
   * (its header "+" posts reels); the store's Shop keeps it. Default true.
   */
  newReelBar?: boolean;
  onNewReel: () => void;
  onAddItem: () => void;
  onOpenSellerView?: () => void;
  onPressReel: (reel: Reel) => void;
  onOpenDetails: (reel: Reel) => void;
}
