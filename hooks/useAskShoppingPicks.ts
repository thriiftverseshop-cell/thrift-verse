import { useEffect } from "react";

/** Accounts already asked since launch — a failed skip must not reopen it on every Home visit. */
const askedThisLaunch = new Set<string>();

/** Lets Home draw first, so the sheet slides up over it instead of racing the tab mount. */
const ASK_DELAY_MS = 600;

/**
 * Opens the picks sheet once for a signed-in buyer who has never answered it
 * — new signups and existing accounts alike, the first time they land on the
 * buyer Home. Saving or dismissing it records `answeredAt`, which ends it.
 */
export function useAskShoppingPicks(userId: string | undefined, needsAsking: boolean, ask: () => void) {
  useEffect(() => {
    if (!userId || !needsAsking || askedThisLaunch.has(userId)) return;
    const timer = setTimeout(() => {
      askedThisLaunch.add(userId);
      ask();
    }, ASK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, needsAsking, ask]);
}
