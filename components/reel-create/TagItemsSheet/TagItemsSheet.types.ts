import type { Product } from "@/lib/types/database";

export interface TagItemsSheetProps {
  visible: boolean;
  /** The seller's taggable listings — still for sale, not rejected. */
  listings: Product[];
  selectedIds: string[];
  onToggle: (productId: string) => void;
  onClose: () => void;
}
