import type { ReelAuthor } from "@/lib/types/reels";

export interface ReelOptionsSheetProps {
  visible: boolean;
  /** The owner sees Reel details; everyone else sees Report. */
  isMine: boolean;
  /** The closet that posted it — the sheet opens on its photo and name. */
  author?: ReelAuthor | null;
  onClose: () => void;
  onOpenDetails: () => void;
  onShare: () => void;
  onSeeCloset: () => void;
  onReport: () => void;
}
