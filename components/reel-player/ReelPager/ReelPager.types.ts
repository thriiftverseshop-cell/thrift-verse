import type React from "react";
import type { Reel, ReelProduct } from "@/lib/types/reels";
import type { SharedValue } from "react-native-reanimated";

export interface ReelPagerProps {
  reels: Reel[];
  /** Viewport height — one reel per screen. */
  height: number;
  /** Passed to every cell: clearance above the video. */
  topInset: number;
  /** Show the comment row under each reel's product card. Default true. */
  showCommentBar?: boolean;
  bottomInset: number;
  /**
   * True while a sheet covers the video, which pauses playback. Comments don't
   * count: that reel keeps playing, shrunk above the panel.
   */
  sheetOpen: boolean;
  /** The reel whose comments are open, and the panel's 0 → 1 / resting height. */
  commentsReelId?: string | null;
  commentsProgress?: SharedValue<number>;
  commentsSheetHeight?: number;
  initialIndex?: number;
  /** Locally followed closets (there's no follows backend yet). */
  followedIds: string[];
  /** Saved product ids, for the rail's Save state. */
  savedIds: string[];
  onEndReached: () => void;
  onIndexChange?: (index: number) => void;
  onWatched: (reel: Reel) => void;
  onLike: (reel: Reel) => void;
  onComments: (reel: Reel) => void;
  onShare: (reel: Reel) => void;
  onSave: (reel: Reel) => void;
  onMore: (reel: Reel) => void;
  onOpenAuthor: (reel: Reel) => void;
  onFollow: (reel: Reel) => void;
  onOpenDetails: (reel: Reel) => void;
  onOpenProduct: (reel: Reel, product: ReelProduct) => void;
  onSeeSimilar: (reel: Reel, product: ReelProduct) => void;
  /** "You're all caught up" (V5b) once the feed is exhausted. */
  ListFooterComponent?: React.ComponentType | React.ReactElement | null;
}
