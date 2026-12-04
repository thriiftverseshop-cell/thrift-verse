import { trackAdClick } from "@/lib/ad-tracking";
import { Events, track } from "@/lib/analytics/events";
import { adTarget, type AdPlacement, type LiveAd } from "@/lib/ads";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback } from "react";
import { useOpenExplore } from "./useOpenExplore";

/**
 * Returns the tap handler for an ad in `placement`, or null for an ad that
 * goes nowhere (so the caller can render it without a press state).
 * Counts the tap, then opens the product, store, reel, Explore category,
 * in-app screen, or website the admin picked.
 */
export function useAdPress(placement: AdPlacement) {
  const router = useRouter();
  const openExplore = useOpenExplore();

  return useCallback(
    (ad: LiveAd): (() => void) | null => {
      const target = adTarget(ad.destination);
      if (!target) return null;

      return () => {
        trackAdClick(ad.id, placement);
        track(Events.AD_CLICKED, { ad_placement: placement });
        if (target.kind === "route") {
          // Campaign entries record which banner brought the entrant in.
          const href =
            ad.destination.type === "campaign"
              ? `${target.href}?src=${encodeURIComponent(`${placement}:${ad.id}`)}`
              : target.href;
          router.push(href as never);
        }
        else if (target.kind === "explore") openExplore(target.category);
        else WebBrowser.openBrowserAsync(target.url).catch(() => {});
      };
    },
    [placement, router, openExplore],
  );
}
