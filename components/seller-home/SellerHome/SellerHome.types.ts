import type { RefObject } from "react";
import type { ScrollView, View } from "react-native";

export interface SellerHomeProps {
  /** Onboarding tour anchors (constants/tourSteps.ts: home_search, home_browse). */
  scrollRef: RefObject<ScrollView | null>;
  searchRef: RefObject<View | null>;
  browseRef: RefObject<View | null>;
}
