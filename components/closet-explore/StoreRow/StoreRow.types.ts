import type { ExploreStore } from "@/lib/explore-search";

export interface StoreRowProps {
  store: ExploreStore;
  following: boolean;
  onToggleFollow: () => void;
  onPress: () => void;
}
