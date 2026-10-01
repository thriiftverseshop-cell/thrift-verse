export interface ReelActionRailProps {
  liked: boolean;
  likeCount: number;
  commentCount: number;
  /** Whether the reel's first item is already in the viewer's Saved tab. */
  saved: boolean;
  /** Your own reel swaps Save for the ⋯ owner menu. */
  isMine: boolean;
  onLike: () => void;
  onComments: () => void;
  onShare: () => void;
  onSave: () => void;
  onMore: () => void;
}
