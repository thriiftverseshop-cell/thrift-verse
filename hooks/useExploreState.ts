import type { ProductCategory } from "@/constants/categories";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useFollows } from "@/hooks/useFollows";
import { STORED_SETS, useStoredStringSet } from "@/hooks/useStoredStringSet";
import { Events, track } from "@/lib/analytics/events";
import { DEFAULT_FILTERS, type ExploreFilters } from "@/lib/explore-filters";
import type { ShoppingPicks } from "@/lib/shopping-preferences";
import { useEffect, useState } from "react";

export type ExploreTab = "all" | "products" | "stores" | "reels";

export const EXPLORE_TABS: { value: ExploreTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "products", label: "Products" },
  { value: "stores", label: "Stores" },
  { value: "reels", label: "Reels" },
];

/**
 * Explore screen state: what's typed, the category (discovery), result filters,
 * the active results tab, the Filters sheet, and device-saved searches/follows.
 * Typing switches discovery to results. `picks` narrows discovery to the
 * buyer's categories and sizes ("Picked for you › See all") until removed.
 */
export function useExploreState(
  initialCategory: ProductCategory | null,
  initialTab: ExploreTab = "all",
  initialPicks: ShoppingPicks | null = null,
) {
  const [text, setText] = useState("");
  const query = useDebouncedValue(text.trim(), 350);
  const [category, setCategory] = useState<ProductCategory | null>(initialCategory);
  const [picks, setPicks] = useState<ShoppingPicks | null>(initialPicks);
  const [filters, setFilters] = useState<ExploreFilters>(DEFAULT_FILTERS);
  const [tab, setTab] = useState<ExploreTab>(initialTab);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const savedSearches = useStoredStringSet(STORED_SETS.savedSearches);
  const follows = useFollows();

  // One per settled (debounced) query — the same moment the results load.
  // The query itself is user text and never goes to analytics.
  useEffect(() => {
    if (query) track(Events.SEARCH);
  }, [query]);

  return {
    text,
    setText,
    clearText: () => setText(""),
    query,
    isSearching: query.length > 0,
    category,
    setCategory,
    picks,
    setPicks,
    filters,
    setFilters,
    tab,
    setTab,
    filtersOpen,
    openFilters: () => setFiltersOpen(true),
    closeFilters: () => setFiltersOpen(false),
    /** Saved on this device only (no saved-search backend yet). */
    isSearchSaved: savedSearches.has(query.toLowerCase()),
    toggleSaveSearch: () => savedSearches.toggle(query.toLowerCase()),
    /** Real follows (047); a guest tapping Follow gets the sign-in prompt. */
    isFollowing: follows.isFollowing,
    toggleFollow: follows.toggleFollow,
    followPromptOpen: follows.followPromptOpen,
    closeFollowPrompt: follows.closeFollowPrompt,
  };
}
