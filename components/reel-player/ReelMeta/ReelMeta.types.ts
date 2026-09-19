import type { ReelAuthor } from "@/lib/types/reels";

export interface ReelMetaProps {
  author: ReelAuthor;
  caption: string;
  following: boolean;
  isMine: boolean;
  onOpenAuthor: () => void;
  onFollow: () => void;
  onOpenDetails: () => void;
}
