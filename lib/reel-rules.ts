import { REEL_LIMITS } from "@/lib/types/reels";
import type { VideoRejection } from "@/lib/types/reels";

/**
 * The rules a picked video has to satisfy, and the small formatters that render
 * one. Pure — deliberately free of expo-video and expo-file-system so screens
 * and tests can import it without pulling a native module in.
 */

/** The parts of an expo-image-picker video asset we actually use. */
export interface PickedVideo {
  uri: string;
  duration?: number | null;
  fileSize?: number | null;
}

/**
 * Why this video can't be a reel, or null when it can — the cheap checks, run
 * the moment it is picked.
 *
 * `duration` is in MILLISECONDS and is often **null on Android**, where the
 * picker's videoMaxDuration doesn't apply to gallery picks either. An unknown
 * length passes here on purpose: prepareVideo re-checks it against the number
 * the player reports, which is the only one that can be trusted. Length is
 * checked before size so the message names the thing a trim would fix.
 */
export function validatePickedVideo(
  asset: PickedVideo,
  sizeBytes: number
): VideoRejection | null {
  if (!asset.uri) return "unreadable";

  const durationMs = asset.duration ?? 0;
  if (durationMs > 0) {
    if (durationMs < REEL_LIMITS.minDurationMs) return "too-short";
    if (durationMs > REEL_LIMITS.maxDurationMs) return "too-long";
  }
  if (sizeBytes > REEL_LIMITS.maxBytes) return "too-large";
  return null;
}

/**
 * The limits as one short line, for every place a seller should know them
 * before picking: the empty tab, the New reel bar, the rejection sheets.
 */
export const REEL_RULES_LINE = `${Math.round(REEL_LIMITS.minDurationMs / 1000)}\u2013${Math.round(
  REEL_LIMITS.maxDurationMs / 1000
)} s \u00b7 up to ${Math.round(REEL_LIMITS.maxBytes / (1024 * 1024))} MB`;

/** "90 seconds" / "80 MB" for sentences that need them spelled out. */
export const REEL_MAX_SECONDS = Math.round(REEL_LIMITS.maxDurationMs / 1000);
export const REEL_MIN_SECONDS = Math.round(REEL_LIMITS.minDurationMs / 1000);
export const REEL_MAX_MB = Math.round(REEL_LIMITS.maxBytes / (1024 * 1024));

/** "31.2 MB" — the number under the upload progress ring. */
export function formatMb(bytes: number): string {
  return `${(Math.max(0, bytes) / (1024 * 1024)).toFixed(1)} MB`;
}

/** "0:24" — durations on cover strips, grid cells and the details sheet. */
export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/**
 * Tall videos fill the screen; anything wider shows whole (TikTok / Instagram).
 * Filling a 9:16 video on a taller phone trims a little off the sides, which
 * nobody notices. Filling a 4:3 or landscape video would crop away most of the
 * picture, so those fit inside the screen over a blurred backdrop instead.
 */
export const REEL_FILL_MAX_ASPECT = 10 / 16;

/**
 * How a reel's video sits in the full-screen player. Reels saved without
 * dimensions keep filling, as they always have.
 */
export function reelVideoFit(width: number | null, height: number | null): "cover" | "contain" {
  if (!width || !height) return "cover";
  return width / height <= REEL_FILL_MAX_ASPECT ? "cover" : "contain";
}
