import type { VideoRejection } from "@/lib/types/reels";

export interface ReelPickerSheetsProps {
  permissionDenied: boolean;
  onDismissPermission: () => void;
  rejection: VideoRejection | null;
  /** The refused video's own length, so the copy can name it. */
  rejectedDurationMs: number;
  onDismissRejection: () => void;
  /** No item can be tagged yet, so there's nothing for a reel to sell. */
  noItems: boolean;
  onDismissNoItems: () => void;
  /** Reopen the gallery — "Pick another video". */
  onPickAgain: () => void | Promise<void>;
}
