import { closetTourSteps, storeTourSteps } from "@/constants/tourSteps";
import { useAuth } from "@/contexts/AuthContext";
import { useTour } from "@/contexts/TourContext";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { useHomeOverlayFree } from "@/lib/home-overlay";
import { useSplashGone } from "@/lib/launch";
import { isOnboardingComplete, isSellerOnboardingComplete } from "@/lib/onboarding";
import { storeHostFor } from "@/lib/open-store";
import { useAppSelector } from "@/store/hooks";
import { useIsFocused } from "expo-router";
import { useEffect, useRef } from "react";
import type { ScrollViewInstance, ViewInstance } from "react-native";

/**
 * The Home guide (constants/tourSteps), shown once to a signed-in account
 * that has finished onboarding — new signups and existing accounts alike, the
 * first time they land on Home. It goes before the picks sheet and the
 * campaign popup (they wait for it). It starts here but walks on to Explore
 * and Profile itself; TourContext ends it if something else opens a screen.
 * Attach the refs in whichever Home renders.
 */
export function useHomeTour(isClosetLayout: boolean) {
  const { isActive, startTour, registerTarget } = useTour();
  const { isGuest } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  const overlayFree = useHomeOverlayFree();
  const isFocused = useIsFocused();
  // Never under the launch splash: wait until it has faded out.
  const splashGone = useSplashGone();

  const scrollRef = useRef<ScrollViewInstance>(null);
  const searchRef = useRef<ViewInstance>(null);
  const storefrontRef = useRef<ViewInstance>(null);
  const setupRef = useRef<ViewInstance>(null);

  useEffect(() => {
    registerTarget("home_search", searchRef);
    registerTarget("home_storefront", storefrontRef);
    registerTarget("home_setup", setupRef);
  }, [registerTarget]);

  const ready = splashGone && !isGuest && !!profile && isOnboardingComplete(profile);
  const sellingReady = !!profile && isSellerOnboardingComplete(profile);
  const username = profile?.store_username ?? null;
  const shopHost = sellingReady && username ? storeHostFor(username) : null;

  useEffect(() => {
    if (!ready || !isFocused || !overlayFree || isActive) return;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    const options = { shopHost, reelsEnabled };
    void startTour(isClosetLayout ? closetTourSteps(options) : storeTourSteps(options));
  }, [ready, isFocused, overlayFree, isActive, isClosetLayout, shopHost, reelsEnabled, startTour]);

  return { scrollRef, searchRef, storefrontRef, setupRef };
}
