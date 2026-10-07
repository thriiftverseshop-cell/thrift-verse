import { REEL_LIMITS } from "../types/reels";
import { formatDuration, formatMb, reelVideoFit, validatePickedVideo } from "../reel-rules";

// The gallery is the only way a reel gets in (Flow 04), and the picker can't be
// trusted to enforce anything: `duration` arrives in MILLISECONDS, is often
// null on Android, and videoMaxDuration doesn't apply to gallery picks there at
// all. These pin the rules so a 5-minute clip can't slip through to the
// uploader — every case here maps to a message on screen R4.

const asset = (duration: number | null, uri = "file:///reel.mp4") => ({ uri, duration });

describe("validatePickedVideo", () => {
  it("accepts a normal reel", () => {
    expect(validatePickedVideo(asset(24_000), 12 * 1024 * 1024)).toBeNull();
  });

  it("accepts the exact boundaries", () => {
    expect(validatePickedVideo(asset(REEL_LIMITS.minDurationMs), 1024)).toBeNull();
    expect(validatePickedVideo(asset(REEL_LIMITS.maxDurationMs), 1024)).toBeNull();
  });

  it("rejects a clip under three seconds", () => {
    expect(validatePickedVideo(asset(2_400), 1024)).toBe("too-short");
  });

  it("rejects a clip over the limit — the Android gallery case", () => {
    expect(validatePickedVideo(asset(72_000), 1024)).toBeNull();
    expect(validatePickedVideo(asset(96_000), 1024)).toBe("too-long");
  });

  it("rejects a file bigger than the cap", () => {
    expect(validatePickedVideo(asset(20_000), REEL_LIMITS.maxBytes + 1)).toBe("too-large");
  });

  // Android's picker often reports no duration at all. Rejecting on that would
  // refuse perfectly good videos, so it passes here and prepareVideo decides
  // using the length the player reports.
  it("lets an unknown duration through", () => {
    expect(validatePickedVideo(asset(null), 1024)).toBeNull();
    expect(validatePickedVideo(asset(0), 1024)).toBeNull();
  });

  it("still rejects an unknown duration when the file is too big", () => {
    expect(validatePickedVideo(asset(null), REEL_LIMITS.maxBytes + 1)).toBe("too-large");
  });

  it("treats a missing uri as unreadable", () => {
    expect(validatePickedVideo(asset(20_000, ""), 1024)).toBe("unreadable");
  });

  it("checks length before size, so the message names the fixable thing", () => {
    expect(validatePickedVideo(asset(120_000), REEL_LIMITS.maxBytes + 1)).toBe("too-long");
  });
});

describe("formatDuration", () => {
  it("pads seconds, the way a player does", () => {
    expect(formatDuration(24_000)).toBe("0:24");
    expect(formatDuration(9_000)).toBe("0:09");
    expect(formatDuration(72_000)).toBe("1:12");
  });

  it("never renders a negative or NaN-looking time", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(-5_000)).toBe("0:00");
  });
});

describe("formatMb", () => {
  it("reports one decimal, as the upload line does", () => {
    expect(formatMb(31.2 * 1024 * 1024)).toBe("31.2 MB");
    expect(formatMb(0)).toBe("0.0 MB");
  });
});

describe("reelVideoFit", () => {
  it("fills the screen with tall videos", () => {
    expect(reelVideoFit(1080, 1920)).toBe("cover"); // 9:16
    expect(reelVideoFit(720, 1280)).toBe("cover");
  });

  it("fits wider videos whole", () => {
    expect(reelVideoFit(1920, 1080)).toBe("contain"); // landscape
    expect(reelVideoFit(1080, 1080)).toBe("contain"); // square
    expect(reelVideoFit(1080, 1350)).toBe("contain"); // 4:5
    expect(reelVideoFit(1080, 1440)).toBe("contain"); // 3:4
  });

  it("keeps filling when the size is unknown", () => {
    expect(reelVideoFit(null, null)).toBe("cover");
    expect(reelVideoFit(0, 1920)).toBe("cover");
  });
});
