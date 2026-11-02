import { useTour } from "@/contexts/TourContext";
import type { TourStepKey } from "@/constants/tourSteps";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import type { ViewInstance } from "react-native";

/**
 * A view the onboarding tour can spotlight: registers the ref under `key`,
 * and measures it when the screen gains focus on that step — and again once
 * `ready` (the view only renders after loading).
 */
export function useTourTarget(key: TourStepKey, ready: boolean) {
  const ref = useRef<ViewInstance>(null);
  const { isActive, isTransitioning, currentStep, registerTarget, measureAndSetSpotlight } = useTour();
  const onStep = isActive && currentStep?.key === key;

  useEffect(() => {
    registerTarget(key, ref);
  }, [key, registerTarget]);

  useFocusEffect(
    useCallback(() => {
      if (onStep) measureAndSetSpotlight(key);
    }, [onStep, key, measureAndSetSpotlight]),
  );

  useEffect(() => {
    if (ready && onStep && !isTransitioning) measureAndSetSpotlight(key);
  }, [ready, onStep, isTransitioning, key, measureAndSetSpotlight]);

  return ref;
}
