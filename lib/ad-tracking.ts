import type { PosterSpot } from "@/lib/posters";
import { supabase } from "@/lib/supabase";
import { AppState } from "react-native";

/**
 * Impressions and taps for admin posters, written to ad_daily_stats through
 * `record_ad_events` (keyed by spot since migration 070). Campaign posters
 * aren't ad rows, so callers only track posters whose source is "ad".
 *
 * An impression is counted once per ad, per placement, per app session — the
 * carousel auto-advancing past the same slide all day is still one view. The
 * caller decides what "seen" means (on screen for a second); this module only
 * dedupes and batches. Taps are sent straight away: they're rarer, and they
 * usually navigate somewhere the app might never come back from.
 *
 * Tracking must never get in the buyer's way, so every failure is swallowed.
 */

type AdEvent = { ad_id: string; placement: PosterSpot; type: "impression" | "click" };

const FLUSH_INTERVAL_MS = 10_000;

const seen = new Set<string>();
let queue: AdEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function send(events: AdEvent[]) {
  if (events.length === 0) return;
  supabase
    .rpc("record_ad_events", { p_events: events })
    .then(({ error }) => {
      // Not migrated yet, or offline: drop the batch rather than retry forever.
      if (error && error.code !== "PGRST202") console.warn("record_ad_events failed:", error.message);
    }, () => {});
}

function flush() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  const batch = queue;
  queue = [];
  send(batch);
}

function ensureBackgroundFlush() {
  if (listening) return;
  listening = true;
  AppState.addEventListener("change", (state) => {
    if (state !== "active") flush();
  });
}

/** Count a view. Safe to call on every render — repeats are ignored. */
export function trackAdImpression(adId: string, placement: PosterSpot) {
  const key = `${placement}:${adId}`;
  if (seen.has(key)) return;
  seen.add(key);

  ensureBackgroundFlush();
  queue.push({ ad_id: adId, placement, type: "impression" });
  if (!timer) timer = setTimeout(flush, FLUSH_INTERVAL_MS);
}

/** Count a tap, sending any pending views with it. */
export function trackAdClick(adId: string, placement: PosterSpot) {
  queue.push({ ad_id: adId, placement, type: "click" });
  flush();
}
