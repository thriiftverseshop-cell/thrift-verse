import type { ExploreStore } from "@/lib/explore-search";

export interface StoreResultsProps {
  query: string;
  /** The viewer's id, so they don't appear in their own results. */
  viewerId?: string;
  isFollowing: (storeId: string) => boolean;
  onToggleFollow: (storeId: string) => void;
  onPressStore: (store: ExploreStore) => void;
  bottomPadding: number;
}
