import type { ReelState } from "@/lib/types/reels";

export interface ReelGridCardProps {
  thumbnailUri: string;
  /** Column width from ProfileProductGrid; the cell is 9:13 of it. */
  width: number;
  /** Views so far. Hidden for a reel nobody can see yet. */
  views?: number;
  /** Price of the first tagged item; the chip is hidden when absent. */
  price?: number;
  durationMs?: number;
  /**
   * Owner-only badge. Omit on public grids (Explore, another closet) where
   * every reel is live by definition.
   */
  state?: ReelState;
  onPress: () => void;
  onLongPress?: () => void;
}
