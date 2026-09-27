import { ExploreScreen } from "@/components/closet-explore";
import { asProductCategory } from "@/constants/categories";
import { EXPLORE_TABS } from "@/hooks/useExploreState";
import { picksFromParams, type PicksParams } from "@/lib/shopping-preferences";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";

/**
 * Marketplace Explore as a pushed stack screen. Store accounts in Seller view
 * have no Explore tab, so their search and browse entry points open this (see
 * hooks/useOpenExplore.ts) — the same Explore as the closet tab, with a back
 * button. It lives at /browse because /explore is the closet tab. Each open
 * carries a fresh `openedAt`, so the screen starts clean on the requested category.
 * The Reels tab's search icon adds `tab=reels&focus=1`: keyboard up, reel results.
 */
export default function BrowseScreen() {
  const router = useRouter();
  const { openedAt, category, tab, focus, ...picks } = useLocalSearchParams<
    {
      openedAt?: string;
      category?: string;
      tab?: string;
      focus?: string;
    } & PicksParams
  >();
  const initialTab = EXPLORE_TABS.find((option) => option.value === tab)?.value;
  return (
    <ExploreScreen
      key={openedAt ?? "browse"}
      initialCategory={asProductCategory(category)}
      initialPicks={picksFromParams(picks)}
      initialTab={initialTab}
      autoFocus={focus === "1"}
      onBack={() => router.back()}
    />
  );
}
