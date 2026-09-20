import { ExploreScreen } from "@/components/closet-explore";
import { asProductCategory } from "@/constants/categories";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";

/**
 * Marketplace Explore as a pushed stack screen. Store accounts in Seller view
 * have no Explore tab, so their search and browse entry points open this (see
 * hooks/useOpenExplore.ts) — the same Explore as the closet tab, with a back
 * button. It lives at /browse because /explore is the closet tab. Each open
 * carries a fresh `openedAt`, so the screen starts clean on the requested category.
 */
export default function BrowseScreen() {
  const router = useRouter();
  const { openedAt, category } = useLocalSearchParams<{ openedAt?: string; category?: string }>();
  return <ExploreScreen key={openedAt ?? "browse"} initialCategory={asProductCategory(category)} onBack={() => router.back()} />;
}
