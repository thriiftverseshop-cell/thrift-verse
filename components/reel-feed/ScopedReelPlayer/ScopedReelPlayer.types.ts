import type { ReelScope } from "@/lib/types/reels";

export interface ScopedReelPlayerProps {
  /** The reel to start on. */
  reelId: string;
  /**
   * The list this reel came from, so swiping continues through it. Omit for a
   * shared link, which plays this reel alone.
   */
  scope?: ReelScope;
  userIds?: string[];
  query?: string;
}
