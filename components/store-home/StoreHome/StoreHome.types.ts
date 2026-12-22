import type { RefObject } from "react";
import type { ScrollViewInstance, ViewInstance } from "react-native";

export interface StoreHomeProps {
  /** Home guide anchors (hooks/useHomeTour): the storefront card, or the setup callout before it. */
  scrollRef: RefObject<ScrollViewInstance | null>;
  storefrontRef: RefObject<ViewInstance | null>;
  setupRef: RefObject<ViewInstance | null>;
}
