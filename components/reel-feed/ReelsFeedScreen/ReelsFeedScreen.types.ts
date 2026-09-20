import type { ReelFeedCopy } from "@/lib/reel-copy";
import type { ReactNode } from "react";

export interface ReelsFeedScreenProps {
  /**
   * Open on this reel, then continue into For You. Set when the viewer tapped
   * a reel somewhere else — a profile grid, the Home rail — so one tap gets
   * them into the endless feed rather than a short scoped list.
   */
  startId?: string;
  /** Empty-state wording. Defaults to the closet's; Seller view passes its own. */
  copy?: ReelFeedCopy;
  /** An action beside the Following / For You tabs — Seller view's Studio button. */
  headerRight?: ReactNode;
}
