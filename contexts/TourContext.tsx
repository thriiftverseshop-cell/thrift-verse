import type { TourScreen, TourStep, TourStepKey } from "@/constants/tourSteps";
import { releaseHomeOverlay, tryHoldHomeOverlay } from "@/lib/home-overlay";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, usePathname } from "expo-router";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ViewInstance } from "react-native";

/**
 * The Home guide (constants/tourSteps): Home hands over its steps, and this
 * spotlights each anchor in turn, opening the step's tab first when it has
 * one (TourOverlay draws a step's sheet). Shown once per install. v2 because the old five-screen tour wrote
 * "@thriftverse:tour_seen" before it was switched off, and those accounts
 * never saw the current app.
 */
const TOUR_SEEN_KEY = "@thriftverse:home_guide_seen_v2";

/** Where each guide screen lives: the route to open and the pathname it shows as. */
const SCREENS: Record<TourScreen, { href: string; pathname: string }> = {
  home: { href: "/(tabs)/home", pathname: "/home" },
  explore: { href: "/(tabs)/explore", pathname: "/explore" },
  reels: { href: "/(tabs)/reels", pathname: "/reels" },
  profile: { href: "/(tabs)/profile", pathname: "/profile" },
};

/**
 * No fixed waits: the anchor is measured every POLL_MS and shown as soon as two
 * reads in a row agree — a tab that is still mounting, or a sheet still sliding
 * up, simply isn't stable yet. A step that never lays out within MAX_WAIT_MS
 * (a section hidden for this account) is skipped.
 */
const POLL_MS = 40;
const MAX_WAIT_MS = 2500;
/** After opening a tab, the old one may still answer for a frame or two. */
const SWITCH_SETTLE_MS = 60;
/** Re-measured after it is shown, in case the screen was still settling (images, banners). */
const SETTLE_MS = [450, 1200];

interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TourContextType {
  isActive: boolean;
  /** Every step of the running guide; empty when none is. */
  steps: TourStep[];
  /** The step the guide is on (it may still be measuring it). */
  currentStep: TourStep | null;
  stepIndex: number;
  totalSteps: number;
  /**
   * What is on screen: a step's anchor and which step it is. On the same
   * screen the last step stays up until the next one is measured, so Next
   * never blinks to an empty backdrop; null while a new screen or sheet opens.
   */
  shown: { rect: SpotlightRect; index: number } | null;
  /** Starts the guide unless it was seen or another Home overlay is up. */
  startTour: (steps: TourStep[]) => Promise<void>;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  registerTarget: (key: TourStepKey, ref: React.RefObject<ViewInstance | null>) => void;
}

const TourContext = createContext<TourContextType | undefined>(undefined);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [shown, setShown] = useState<TourContextType["shown"]>(null);
  const isActive = steps.length > 0;

  const targetRefs = useRef<Map<TourStepKey, React.RefObject<ViewInstance | null>>>(new Map());
  const startingRef = useRef(false);
  const holdingRef = useRef(false);
  /** Finished this launch — saves Home a storage read on every later focus. */
  const seenRef = useRef(false);
  /** Which way the user last moved, so a missing anchor is skipped that way. */
  const directionRef = useRef<1 | -1>(1);
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  // Declared before the measuring effect, so it is current when that runs.
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);
  /** Where the guide started (Home), always one of its screens. */
  const startPathRef = useRef(pathname);

  const currentStep = isActive ? (steps[stepIndex] ?? null) : null;

  const endTour = useCallback(() => {
    seenRef.current = true;
    void AsyncStorage.setItem(TOUR_SEEN_KEY, "true");
    setSteps([]);
    setStepIndex(0);
    setShown(null);
    if (holdingRef.current) {
      holdingRef.current = false;
      releaseHomeOverlay();
    }
  }, []);

  const startTour = useCallback(async (next: TourStep[]) => {
    if (next.length === 0 || seenRef.current || startingRef.current || holdingRef.current) return;
    startingRef.current = true;
    try {
      if ((await AsyncStorage.getItem(TOUR_SEEN_KEY)) === "true") {
        seenRef.current = true;
        return;
      }
      // The picks sheet or campaign popup got there first: Home asks again
      // once it closes.
      if (!tryHoldHomeOverlay()) return;
      holdingRef.current = true;
      directionRef.current = 1;
      startPathRef.current = pathnameRef.current;
      setShown(null);
      setStepIndex(0);
      setSteps(next);
    } finally {
      startingRef.current = false;
    }
  }, []);

  const goTo = useCallback(
    (index: number) => {
      if (index < 0) return;
      if (index >= steps.length) {
        endTour();
        return;
      }
      // Another screen or sheet: clear now, the old ring would point at
      // nothing. Same screen: keep it up until the next one is measured.
      const from = steps[stepIndex];
      const to = steps[index];
      if (from?.screen !== to?.screen || from?.sheet !== to?.sheet) setShown(null);
      setStepIndex(index);
    },
    [steps, stepIndex, endTour],
  );

  const nextStep = useCallback(() => {
    directionRef.current = 1;
    goTo(stepIndex + 1);
  }, [goTo, stepIndex]);

  const prevStep = useCallback(() => {
    directionRef.current = -1;
    goTo(stepIndex - 1);
  }, [goTo, stepIndex]);

  // Show the current step: open its tab if it has one (TourOverlay draws its
  // sheet), then measure its anchor. An anchor that never
  // lays out (a section hidden for this account) is skipped rather than
  // leaving a blank backdrop. Once shown it is measured again a couple of
  // times, so a screen that was still settling doesn't leave the ring off.
  useEffect(() => {
    if (!currentStep) return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void) => {
      timers.push(
        setTimeout(() => {
          if (!cancelled) fn();
        }, ms),
      );
    };
    const same = (a: SpotlightRect, b: SpotlightRect) =>
      Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;

    const measure = (onRect: (rect: SpotlightRect) => void, onMissing: () => void) => {
      const ref = targetRefs.current.get(currentStep.key);
      if (!ref?.current) {
        onMissing();
        return;
      }
      ref.current.measureInWindow((x, y, width, height) => {
        if (cancelled) return;
        if (width > 0 && height > 0) onRect({ x, y, width, height });
        else onMissing();
      });
    };

    const settle = () =>
      measure(
        (rect) =>
          setShown((prev) =>
            prev && prev.index === stepIndex && same(prev.rect, rect) ? prev : { rect, index: stepIndex },
          ),
        () => {},
      );

    const show = (rect: SpotlightRect) => {
      setShown({ rect, index: stepIndex });
      for (const ms of SETTLE_MS) later(ms, settle);
    };

    let waited = 0;
    let last: SpotlightRect | null = null;
    const poll = () => {
      waited += POLL_MS;
      if (waited <= MAX_WAIT_MS) {
        later(POLL_MS, attempt);
      } else if (last) {
        // On screen but still moving (a busy screen): show it where it is now.
        show(last);
      } else if (directionRef.current === -1 && stepIndex === 0) {
        directionRef.current = 1;
        goTo(1);
      } else {
        goTo(stepIndex + directionRef.current);
      }
    };
    const attempt = () =>
      measure(
        (rect) => {
          if (last && same(last, rect)) {
            show(rect);
            return;
          }
          last = rect;
          poll();
        },
        () => {
          last = null;
          poll();
        },
      );

    // A sheet step's sheet is drawn by TourOverlay as soon as the step is
    // current; polling simply waits out its slide.
    const target = currentStep.screen ? SCREENS[currentStep.screen] : null;
    const switching = !!target && pathnameRef.current !== target.pathname;
    if (switching) router.navigate(target.href as never);
    later(switching ? SWITCH_SETTLE_MS : 0, attempt);

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [currentStep, stepIndex, goTo]);

  // Something else opened a screen mid-guide (a deep link, a notification
  // tap): end it rather than leave it over a page it doesn't know. The guide's
  // own tabs are fine — it opens them itself. Nothing behind the overlay can
  // be tapped, so this only catches outside navigation.
  useEffect(() => {
    if (!isActive) return;
    const allowed = new Set<string>([SCREENS.home.pathname, startPathRef.current]);
    for (const step of steps) if (step.screen) allowed.add(SCREENS[step.screen].pathname);
    if (!allowed.has(pathname)) endTour();
  }, [pathname, isActive, steps, endTour]);

  // Unmounting mid-guide must not leave Home held for the other overlays.
  useEffect(
    () => () => {
      if (holdingRef.current) releaseHomeOverlay();
    },
    [],
  );

  const registerTarget = useCallback((key: TourStepKey, ref: React.RefObject<ViewInstance | null>) => {
    targetRefs.current.set(key, ref);
  }, []);

  return (
    <TourContext.Provider
      value={{
        isActive,
        steps,
        currentStep,
        stepIndex,
        totalSteps: steps.length,
        shown,
        startTour,
        nextStep,
        prevStep,
        skipTour: endTour,
        registerTarget,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error("useTour must be used within a TourProvider");
  }
  return context;
}

/** A ref the guide can spotlight under `key` — for anchors outside Home's own sections. */
export function useTourAnchor(key: TourStepKey | null) {
  const ref = useRef<ViewInstance>(null);
  const { registerTarget } = useTour();
  useEffect(() => {
    if (key) registerTarget(key, ref);
  }, [key, registerTarget]);
  return ref;
}
