import type { SellerNoun } from "@/lib/reel-copy";

export interface ReelReportSheetProps {
  visible: boolean;
  reelId: string | null;
  /** Named in the anonymity line, so the promise is concrete. */
  ownerHandle?: string | null;
  /** Whether the reel is a store's or a closet's, for that same line. */
  ownerNoun?: SellerNoun;
  onClose: () => void;
  /** The report landed — the caller closes and confirms. */
  onSent: () => void;
}
