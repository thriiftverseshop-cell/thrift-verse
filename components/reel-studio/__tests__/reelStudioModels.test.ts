import { filterReels, studioChips, studioSummary, tapRate, tapRateLine } from "@/components/reel-studio/reelStudioModels";
import type { MyReelStats, Reel } from "@/lib/types/reels";

const stats = (over: Partial<MyReelStats> = {}): MyReelStats => ({
  total: 4,
  live: 2,
  inReview: 1,
  hidden: 1,
  removed: 0,
  views: 1000,
  likes: 40,
  comments: 6,
  taps: 53,
  topReelId: "r1",
  ...over,
});

const reel = (id: string, state: Reel["state"]) => ({ id, state }) as Reel;

describe("studioChips — only the states the seller has", () => {
  it("leads with All and leaves out empty states", () => {
    expect(studioChips(stats()).map((chip) => chip.value)).toEqual(["all", "live", "in_review", "hidden"]);
  });

  it("carries each count", () => {
    expect(studioChips(stats())).toContainEqual({ value: "live", label: "Live", count: 2 });
  });

  it("has nothing to show before the stats land", () => {
    expect(studioChips(null)).toEqual([]);
  });
});

describe("filterReels", () => {
  it("keeps everything under All, and one state otherwise", () => {
    const reels = [reel("a", "live"), reel("b", "hidden")];
    expect(filterReels(reels, "all")).toHaveLength(2);
    expect(filterReels(reels, "hidden").map((r) => r.id)).toEqual(["b"]);
  });
});

describe("tap rate — the share of views that shopped", () => {
  it("is taps over views, capped at one", () => {
    expect(tapRate(1000, 53)).toBeCloseTo(0.053);
    expect(tapRate(10, 40)).toBe(1);
  });

  it("says so honestly before anyone has watched", () => {
    expect(tapRate(0, 0)).toBe(0);
    expect(tapRateLine(0, 0)).toBe("No views yet");
    expect(tapRateLine(1000, 53)).toBe("5.3% of views tapped an item");
  });
});

describe("studioSummary", () => {
  it("reads as one line on the profile", () => {
    expect(studioSummary(stats({ total: 1, views: 3400, taps: 180 }))).toBe("1 reel · 3.4K views · 180 item taps");
  });
});
