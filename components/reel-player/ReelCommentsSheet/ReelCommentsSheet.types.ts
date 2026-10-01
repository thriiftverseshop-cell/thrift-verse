import type { SellerNoun } from "@/lib/reel-copy";
import type { SharedValue } from "react-native-reanimated";

export interface ReelCommentsSheetProps {
  visible: boolean;
  reelId: string | null;
  /** The closet that posted it — its comments wear the SELLER chip. */
  reelOwnerId: string | null;
  /** Used in the empty state: "@rima usually answers within a day". */
  ownerHandle?: string | null;
  /** Whether a store or a closet posted it — the question hint says which. */
  ownerNoun?: SellerNoun;
  /** True when the viewer owns this reel, so only they see Reply. */
  viewerIsOwner: boolean;
  /**
   * 0 closed → 1 open, from `useReelCommentsPanel`. The panel drives it; the
   * reel underneath reads the same value to shrink into the space above.
   */
  progress: SharedValue<number>;
  /** Panel height at rest, before the keyboard grows it. */
  sheetHeight: number;
  /** Called once the panel has animated out. */
  onClose: () => void;
  /** A guest tapped send — called after the panel has closed; open sign-in. */
  onRequireAccount: () => void;
}
