import { ExploreScreen } from "@/components/closet-explore";
import { asProductCategory } from "@/constants/categories";
import { picksFromParams, type PicksParams } from "@/lib/shopping-preferences";
import { useLocalSearchParams } from "expo-router";

/**
 * Explore tab — closet accounts only (store accounts use app/browse.tsx).
 * Each open from Home carries a fresh `openedAt`, so the screen remounts and
 * starts clean on the requested category — or on the buyer's picks
 * (`cats`/`size`/`shoe`, from "Picked for you › See all"); tapping the tab
 * keeps its state.
 */
export default function ExploreTab() {
  const { openedAt, category, ...picks } = useLocalSearchParams<{ openedAt?: string; category?: string } & PicksParams>();
  return (
    <ExploreScreen
      key={openedAt ?? "tab"}
      initialCategory={asProductCategory(category)}
      initialPicks={picksFromParams(picks)}
    />
  );
}
