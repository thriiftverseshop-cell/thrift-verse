import { track } from "../events";
import { activeReferral, captureReferralFromUrl, parseReferral, REFERRAL_WINDOW_MS, withReferral } from "../referral";

jest.mock("../events", () => ({
  ...jest.requireActual("../events"),
  track: jest.fn(),
}));

const CREATOR = "0B7C6A4E-1F2D-4C3B-9A8E-7D6C5B4A3F21";

describe("parseReferral", () => {
  it("reads the creator and campaign from a link", () => {
    expect(parseReferral(`thriftverse://product/p1?ref=${CREATOR}&utm_campaign=new%20year`, 5)).toEqual({
      creatorId: CREATOR.toLowerCase(),
      campaign: "new year",
      at: 5,
    });
  });

  it("accepts campaign= as well as utm_campaign=", () => {
    expect(parseReferral(`https://thriftverse.shop/product/p1?campaign=tihar&ref=${CREATOR}`)?.campaign).toBe("tihar");
  });

  it("ignores links without a ref, or with something that isn't a user id", () => {
    expect(parseReferral("thriftverse://product/p1")).toBeNull();
    expect(parseReferral("thriftverse://product/p1?ref=someone@example.com")).toBeNull();
    expect(parseReferral("thriftverse://product/p1?ref=%E0%A4")).toBeNull();
    expect(parseReferral(null)).toBeNull();
  });
});

describe("captureReferralFromUrl", () => {
  it("tracks the click and remembers the creator", async () => {
    await captureReferralFromUrl(`thriftverse://store/s1?ref=${CREATOR}`);
    expect(track).toHaveBeenCalledWith("referral_link_clicked", { creator_id: CREATOR.toLowerCase(), campaign: undefined });
    expect((await activeReferral())?.creatorId).toBe(CREATOR.toLowerCase());
  });

  it("does nothing for an ordinary link", async () => {
    await captureReferralFromUrl("thriftverse://payment/callback");
    expect(track).not.toHaveBeenCalled();
    expect(await activeReferral()).toBeNull();
  });

  it("forgets a referral once the window has passed", async () => {
    await captureReferralFromUrl(`thriftverse://store/s1?ref=${CREATOR}`);
    expect(await activeReferral(Date.now() + REFERRAL_WINDOW_MS + 1)).toBeNull();
    expect(await activeReferral()).toBeNull();
  });
});

describe("withReferral", () => {
  it("adds ref to a link, keeping its query and hash", () => {
    expect(withReferral("https://thriftverse.shop/product/p1", "c1")).toBe("https://thriftverse.shop/product/p1?ref=c1");
    expect(withReferral("https://x.shop/p?a=1#top", "c1")).toBe("https://x.shop/p?a=1&ref=c1#top");
  });

  it("leaves the link alone for someone who isn't a creator", () => {
    expect(withReferral("https://thriftverse.shop/product/p1", undefined)).toBe("https://thriftverse.shop/product/p1");
  });
});
