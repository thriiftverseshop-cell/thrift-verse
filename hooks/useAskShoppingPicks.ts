import { tryHoldHomeOverlay, useHomeOverlayFree } from "@/lib/home-overlay";
import { useEffect } from "react";

/** Accounts already asked since launch — a failed skip must not reopen it on every Home visit. */
const askedThisLaunch = new Set<string>();

/** Lets Home draw first, so the sheet slides up over it instead of racing the tab mount. */
const ASK_DELAY_MS = 600;

/**
 * Opens the picks sheet once for a signed-in buyer who has never answered it
 * — new signups and existing accounts alike, the first time they land on the
 * buyer Home. Saving or dismissing it records `answeredAt`, which ends it.
 * Waits while another Home overlay (the campaign popup) is up; the hold it
 * takes is released by closePicks.
 */
export function useAskShoppingPicks(userId: string | undefined, needsAsking: boolean, ask: () => void) {
  const overlayFree = useHomeOverlayFree();

  useEffect(() => {
    if (!userId || !needsAsking || !overlayFree || askedThisLaunch.has(userId)) return;
    const timer = setTimeout(() => {
      // Something else opened first: this effect runs again once it closes.
      if (!tryHoldHomeOverlay()) return;
      askedThisLaunch.add(userId);
      ask();
    }, ASK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, needsAsking, overlayFree, ask]);
}
