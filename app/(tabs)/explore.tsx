import { ExploreScreen } from "@/components/closet-explore";
import { PRODUCT_CATEGORIES, type ProductCategory } from "@/constants/categories";
import { useLocalSearchParams } from "expo-router";

function asCategory(value?: string): ProductCategory | null {
  return (PRODUCT_CATEGORIES as readonly string[]).includes(value ?? "") ? (value as ProductCategory) : null;
}

/**
 * Explore tab — closet accounts only (store accounts use app/browse.tsx).
 * Each open from Home carries a fresh `openedAt`, so the screen remounts and
 * starts clean on the requested category; tapping the tab keeps its state.
 */
export default function ExploreTab() {
  const { openedAt, category } = useLocalSearchParams<{ openedAt?: string; category?: string }>();
  return <ExploreScreen key={openedAt ?? "tab"} initialCategory={asCategory(category)} />;
}
