import type { RefObject } from "react";
import type { ScrollViewInstance, ViewInstance } from "react-native";

export interface BuyerHomeProps {
  /** Home guide anchors (hooks/useHomeTour); the closet guide spotlights search. */
  scrollRef: RefObject<ScrollViewInstance | null>;
  searchRef: RefObject<ViewInstance | null>;
}
