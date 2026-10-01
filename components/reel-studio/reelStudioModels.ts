import { formatCount } from "@/lib/format-count";
import type { MyReelStats, Reel, ReelState } from "@/lib/types/reels";

/**
 * What the Reel studio shows: the state filters, and the numbers that say
 * whether a reel is doing its job — views are attention, item taps are
 * shopping. Pure — no React.
 */

export type StudioFilter = "all" | ReelState;

const STATE_LABELS: Record<ReelState, string> = {
  live: "Live",
  in_review: "In review",
  hidden: "Hidden",
  removed: "Removed",
};

export interface StudioChip {
  value: StudioFilter;
  label: string;
  count: number;
}

/** "All" plus every state the seller actually has reels in. */
export function studioChips(stats: MyReelStats | null): StudioChip[] {
  if (!stats) return [];
  const counts: Record<ReelState, number> = {
    live: stats.live,
    in_review: stats.inReview,
    hidden: stats.hidden,
    removed: stats.removed,
  };
  const states = (Object.keys(STATE_LABELS) as ReelState[])
    .filter((state) => counts[state] > 0)
    .map((state) => ({ value: state as StudioFilter, label: STATE_LABELS[state], count: counts[state] }));
  return [{ value: "all", label: "All", count: stats.total }, ...states];
}

export function filterReels(reels: Reel[], filter: StudioFilter): Reel[] {
  return filter === "all" ? reels : reels.filter((reel) => reel.state === filter);
}

/** The share of views that tapped a tagged item, 0–1. */
export function tapRate(views: number, taps: number): number {
  return views > 0 ? Math.min(1, taps / views) : 0;
}

/** "5.3% of views tapped an item", or the honest blank before anyone has watched. */
export function tapRateLine(views: number, taps: number): string {
  if (views === 0) return "No views yet";
  return `${(tapRate(views, taps) * 100).toFixed(1)}% of views tapped an item`;
}

/** "12 reels · 3.4K views · 180 item taps" — the studio link on the profile. */
export function studioSummary(stats: MyReelStats): string {
  return [
    `${formatCount(stats.total)} ${stats.total === 1 ? "reel" : "reels"}`,
    `${formatCount(stats.views)} views`,
    `${formatCount(stats.taps)} item taps`,
  ].join(" · ");
}
