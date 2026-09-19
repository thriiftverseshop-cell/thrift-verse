import type { ReelState } from "@/lib/types/reels";

export interface ReelStatusBannerProps {
  state: ReelState;
  /** The admin's reason, shown only on a removed reel. */
  reason?: string | null;
  /** Name of the tagged item still in review, to say what it's waiting on. */
  pendingItem?: string | null;
  onUnhide?: () => void;
}
