import type { Reel, ReelProduct } from "@/lib/types/reels";

export interface ReelInfoSheetProps {
  visible: boolean;
  reel: Reel | null;
  following: boolean;
  onClose: () => void;
  onOpenAuthor: () => void;
  onFollow: () => void;
  onOpenProduct: (product: ReelProduct) => void;
  onSeeSimilar: (product: ReelProduct) => void;
  onReport: () => void;
}
