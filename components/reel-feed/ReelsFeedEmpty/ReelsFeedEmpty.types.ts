import type { ReelFeedCopy } from "@/lib/reel-copy";

export interface ReelsFeedEmptyProps {
  /** The page couldn't load — offline, or the feed failed. */
  failed: boolean;
  tab: "following" | "for_you";
  /** The viewer's follows are known; until then Following shows a spinner. */
  followsReady: boolean;
  hasFollows: boolean;
  isSignedIn: boolean;
  /** Closet or store wording (lib/reel-copy). */
  copy: ReelFeedCopy;
  onRetry: () => void;
  onSwitchTab: () => void;
  onExplore: () => void;
  /** Open the gallery to post the first reel. */
  onPostFirst: () => void;
}
