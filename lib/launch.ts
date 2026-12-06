import { useSyncExternalStore } from "react";

/**
 * "The app knows where to go" — the moment the launch splash may leave.
 *
 * app/index.tsx resolves the session and calls markLaunchReady() right before
 * it routes; components/app-launch/AnimatedSplash listens and plays its exit
 * over the screen that is mounting underneath. Once set it stays set: a later
 * re-run of start-up (the offline screen's "Try again") never brings the
 * splash back.
 */
let ready = false;
const listeners = new Set<() => void>();

export function markLaunchReady() {
  if (ready) return;
  ready = true;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLaunchReady() {
  return useSyncExternalStore(
    subscribe,
    () => ready,
    () => ready,
  );
}
