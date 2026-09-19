import type { Reel, ReelProduct } from "@/lib/types/reels";
import type { SharedValue } from "react-native-reanimated";

export interface ReelItemProps {
  reel: Reel;
  /** Full cell height — one reel fills the viewport exactly. */
  height: number;
  /** Space taken above the video — the status bar, or the feed's tab row. */
  topInset: number;
  /** Space the floating tab bar and home indicator need at the bottom. */
  bottomInset: number;
  /**
   * The comment row under the product card. Off in the Reels tab, where the
   * rail's comment button is the way in and the tab bar already crowds the
   * bottom; on in the player a profile or search opens.
   */
  showCommentBar?: boolean;
  /** False for cells far from the active one: no player, cover only. */
  mounted: boolean;
  playing: boolean;
  /** The viewer tapped to pause this reel. Cleared by the pager on scroll. */
  paused: boolean;
  onTogglePause: () => void;
  muted: boolean;
  /**
   * 0 → 1 as the comments panel opens over this reel. Only the reel whose
   * comments are open gets it; the video shrinks into the space above.
   */
  commentsProgress?: SharedValue<number>;
  /** Resting height of that panel — what the video has to clear. */
  commentsSheetHeight?: number;
  following: boolean;
  saved: boolean;
  onToggleMute: () => void;
  /** Called once the reel has actually played for a couple of seconds. */
  onWatched: () => void;
  onLike: () => void;
  onComments: () => void;
  onShare: () => void;
  onSave: () => void;
  onMore: () => void;
  onOpenAuthor: () => void;
  onFollow: () => void;
  onOpenDetails: () => void;
  onOpenProduct: (product: ReelProduct) => void;
  onSeeSimilar: (product: ReelProduct) => void;
}
