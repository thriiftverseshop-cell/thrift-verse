import { useTour } from "@/contexts/TourContext";
import { useEffect, useRef } from "react";
import type { ScrollViewInstance, ViewInstance } from "react-native";

/**
 * Onboarding-tour anchors for Home (constants/tourSteps.ts: home_search,
 * home_browse). Attach the refs in whichever Home renders; this scrolls to the
 * active step and spotlights it.
 */
export function useHomeTour() {
  const { isActive, isTransitioning, currentStep, registerTarget, measureAndSetSpotlight } = useTour();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const searchRef = useRef<ViewInstance>(null);
  const browseRef = useRef<ViewInstance>(null);

  useEffect(() => {
    registerTarget("home_search", searchRef);
    registerTarget("home_browse", browseRef);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isActive || isTransitioning) return;
    if (currentStep?.key === "home_search") {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      const timer = setTimeout(() => measureAndSetSpotlight("home_search"), 200);
      return () => clearTimeout(timer);
    }
    if (currentStep?.key === "home_browse") {
      scrollRef.current?.scrollToEnd({ animated: true });
      const timer = setTimeout(() => measureAndSetSpotlight("home_browse"), 350);
      return () => clearTimeout(timer);
    }
  }, [isActive, isTransitioning, currentStep?.key, measureAndSetSpotlight]);

  return { scrollRef, searchRef, browseRef };
}
