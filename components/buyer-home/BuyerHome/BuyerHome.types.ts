import type { RefObject } from "react";
import type { ScrollViewInstance, ViewInstance } from "react-native";

export interface BuyerHomeProps {
  /** Onboarding tour anchors (constants/tourSteps.ts: home_search, home_browse). */
  scrollRef: RefObject<ScrollViewInstance | null>;
  searchRef: RefObject<ViewInstance | null>;
  browseRef: RefObject<ViewInstance | null>;
}
