import { useToast } from "@/contexts/ToastContext";
import { useCallback } from "react";
import { useIsOnline } from "./useIsOnline";

/**
 * Returns a `requireOnline` function that runs `action` when the device is
 * online, or otherwise explains why nothing happened.
 *
 * Offline mode is read-only. Every write (buying, offers, order actions,
 * posting, likes, follows, saves) goes through this rather than being queued:
 * listings are one of a kind, so a write replayed later can collide with an
 * item that has already sold.
 *
 * @example
 * const requireOnline = useOnlineGate();
 * const onBuy = () => requireOnline(() => router.push(`/checkout?productId=${id}`));
 */
export function useOnlineGate() {
  const isOnline = useIsOnline();
  const toast = useToast();

  return useCallback(
    (action: () => void) => {
      if (isOnline) {
        action();
        return;
      }
      toast.warning("Connect to the internet and try again.", "You're offline");
    },
    [isOnline, toast],
  );
}
