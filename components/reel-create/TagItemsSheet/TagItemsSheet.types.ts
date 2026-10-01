import type { Product } from "@/lib/types/database";

/** Search and paging for a store's catalogue. */
export interface TagSearch {
  value: string;
  onChange: (value: string) => void;
  /** The search is still settling or loading. */
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}

export interface TagItemsSheetProps {
  visible: boolean;
  /** The seller's taggable listings — still for sale, not rejected. */
  listings: Product[];
  selectedIds: string[];
  onToggle: (productId: string) => void;
  onClose: () => void;
  /** Stores: a search box, stock on each row and "Show more". Omitted for closets. */
  search?: TagSearch | null;
}
