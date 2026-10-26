import { useSyncExternalStore } from "react";

/**
 * Home's overlays (campaign popup, picks sheet) each sit in a native Modal,
 * and iOS presents one Modal at a time: a second one opened over the first
 * never shows, and once the first closes it's left behind as an invisible
 * layer that swallows every touch — Home looks frozen. So they take turns:
 * an overlay holds Home while it's up, and the ones that open by themselves
 * wait until nothing is held.
 */
let held = 0;
const listeners = new Set<() => void>();

/** Lets the closing Modal's fade finish before the next one presents. */
const SETTLE_MS = 400;

function setHeld(next: number) {
  held = Math.max(0, next);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getFree = () => held === 0;

/** For an overlay the user opened: holds Home whatever else is up. */
export function holdHomeOverlay() {
  setHeld(held + 1);
}

/** For an overlay that opens by itself: holds Home only if nothing else does. */
export function tryHoldHomeOverlay(): boolean {
  if (held > 0) return false;
  setHeld(1);
  return true;
}

/**
 * For an overlay that opens by itself once its data is in: calls `open`
 * holding Home — now if nothing else does, else when the other one closes.
 * Returns a cancel.
 */
export function holdHomeOverlayWhenFree(open: () => void): () => void {
  const attempt = () => {
    if (!tryHoldHomeOverlay()) return;
    listeners.delete(attempt);
    open();
  };
  listeners.add(attempt);
  attempt();
  return () => {
    listeners.delete(attempt);
  };
}

/** Call once when an overlay that held Home closes. */
export function releaseHomeOverlay() {
  setTimeout(() => setHeld(held - 1), SETTLE_MS);
}

/** True while no overlay holds Home — re-renders when that changes. */
export function useHomeOverlayFree() {
  return useSyncExternalStore(subscribe, getFree);
}
