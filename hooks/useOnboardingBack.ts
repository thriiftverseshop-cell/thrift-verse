import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";

/**
 * Route the Android hardware back button through the SAME handler as the header
 * back icon on onboarding screens.
 *
 * Why this is needed: onboarding steps are often entered via `router.replace`
 * (fresh app launch, or a resume after the app was killed), which leaves the
 * native back stack empty. Android's default `hardwareBackPress` would then pop
 * to nothing — silently exiting the app or stranding the user — instead of moving
 * to the logically-previous step. Handling the event explicitly (and returning
 * `true` to signal we consumed it) keeps hardware-back and the on-screen back
 * button behaving identically and predictably.
 *
 * A ref keeps the latest handler without re-subscribing on every render, so
 * callers can pass an inline `handleBack` without memoizing it.
 */
export function useOnboardingBack(onBack: () => void) {
  const handlerRef = useRef(onBack);
  handlerRef.current = onBack;

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        handlerRef.current();
        return true; // we handled it — prevent the default pop/exit
      },
    );
    return () => subscription.remove();
  }, []);
}
