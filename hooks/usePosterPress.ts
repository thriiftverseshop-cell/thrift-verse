import { trackAdClick } from "@/lib/ad-tracking";
import { Events, track } from "@/lib/analytics/events";
import { posterTarget, type Poster, type PosterSpot } from "@/lib/posters";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback } from "react";
import { useOpenExplore } from "./useOpenExplore";

/**
 * Returns the tap handler for a poster in `spot`, or null for a poster that
 * goes nowhere (so the caller can render it without a press state).
 * Counts the tap (admin posters only), then opens the campaign, in-app
 * screen, Explore category, or website the admin picked.
 */
export function usePosterPress(spot: PosterSpot) {
  const router = useRouter();
  const openExplore = useOpenExplore();

  return useCallback(
    (poster: Poster): (() => void) | null => {
      const target = posterTarget(poster, spot);
      if (!target) return null;

      return () => {
        if (poster.source === "ad") trackAdClick(poster.id, spot);
        track(Events.AD_CLICKED, { ad_placement: spot });
        if (target.kind === "route") router.push(target.href as never);
        else if (target.kind === "explore") openExplore(target.category);
        else WebBrowser.openBrowserAsync(target.url).catch(() => {});
      };
    },
    [spot, router, openExplore],
  );
}
