import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  campaignDraftKey,
  clearCampaignDraft,
  getCampaignDraft,
  saveCampaignDraft,
} from "../campaign-draft";

const KEY = campaignDraftKey("lucky-lakh", "user-1", false);

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe("campaign draft", () => {
  it("returns null before anything is written", async () => {
    await expect(getCampaignDraft(KEY)).resolves.toBeNull();
  });

  it("round-trips a draft", async () => {
    await saveCampaignDraft(KEY, { fullName: "Rima Shrestha", activity: "reel", confirmMentioned: true });
    await expect(getCampaignDraft(KEY)).resolves.toEqual({
      fullName: "Rima Shrestha",
      activity: "reel",
      confirmMentioned: true,
    });
  });

  it("keeps a fix separate from the first attempt, and accounts apart", async () => {
    await saveCampaignDraft(KEY, { fullName: "First try" });
    expect(campaignDraftKey("lucky-lakh", "user-1", true)).not.toBe(KEY);
    expect(campaignDraftKey("lucky-lakh", "user-2", false)).not.toBe(KEY);
    await expect(getCampaignDraft(campaignDraftKey("lucky-lakh", "user-1", true))).resolves.toBeNull();
    await expect(getCampaignDraft(campaignDraftKey("lucky-lakh", "user-2", false))).resolves.toBeNull();
  });

  it("is gone once cleared", async () => {
    await saveCampaignDraft(KEY, { fullName: "Rima" });
    await clearCampaignDraft(KEY);
    await expect(getCampaignDraft(KEY)).resolves.toBeNull();
  });

  it("drops a draft older than 30 days", async () => {
    const old = Date.now() - 31 * 24 * 60 * 60 * 1000;
    await AsyncStorage.setItem(KEY, JSON.stringify({ values: { fullName: "Old" }, ts: old }));
    await expect(getCampaignDraft(KEY)).resolves.toBeNull();
    await expect(AsyncStorage.getItem(KEY)).resolves.toBeNull();
  });

  it("treats unreadable storage as no draft", async () => {
    (AsyncStorage.getItem as unknown as jest.Mock).mockRejectedValueOnce(new Error("disk full"));
    await expect(getCampaignDraft(KEY)).resolves.toBeNull();
  });
});
