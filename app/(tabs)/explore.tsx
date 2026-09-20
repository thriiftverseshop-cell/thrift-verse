import { ExploreScreen } from "@/components/closet-explore";
import { asProductCategory } from "@/constants/categories";
import { useLocalSearchParams } from "expo-router";

/**
 * Explore tab — closet accounts only (store accounts use app/browse.tsx).
 * Each open from Home carries a fresh `openedAt`, so the screen remounts and
 * starts clean on the requested category; tapping the tab keeps its state.
 */
export default function ExploreTab() {
  const { openedAt, category } = useLocalSearchParams<{ openedAt?: string; category?: string }>();
  return <ExploreScreen key={openedAt ?? "tab"} initialCategory={asProductCategory(category)} />;
}
