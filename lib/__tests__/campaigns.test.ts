import {
  campaignErrorMessage,
  campaignTimeLabels,
  fetchCampaign,
  localMobile,
  normalizeNepaliMobile,
  normalizeProfileUrl,
  submitCampaignEntry,
  toProfileUrl,
} from "../campaigns";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

beforeEach(() => mockRpc.mockReset());

describe("normalizeNepaliMobile", () => {
  it("accepts every way a Nepali mobile gets typed", () => {
    for (const raw of ["9812345678", "09812345678", "+977 981-234-5678", "977-98-1234-5678", "+9779812345678"]) {
      expect(normalizeNepaliMobile(raw)).toBe("+9779812345678");
    }
  });

  it("keeps a local number that happens to start with 977", () => {
    expect(normalizeNepaliMobile("9771234567")).toBe("+9779771234567");
  });

  it("rejects landlines and junk", () => {
    expect(normalizeNepaliMobile("9512345678")).toBeNull();
    expect(normalizeNepaliMobile("12345")).toBeNull();
    expect(normalizeNepaliMobile("")).toBeNull();
  });

  it("strips the prefix for the field beside +977", () => {
    expect(localMobile("+9779812345678")).toBe("9812345678");
    expect(localMobile("9812345678")).toBe("9812345678");
    expect(localMobile(null)).toBe("");
  });
});

describe("toProfileUrl", () => {
  it("turns a handle into the platform's profile link", () => {
    expect(toProfileUrl("instagram", "@asha.rai")).toBe("https://instagram.com/asha.rai");
    expect(toProfileUrl("instagram", "asha_rai")).toBe("https://instagram.com/asha_rai");
    expect(toProfileUrl("tiktok", "asha")).toBe("https://tiktok.com/@asha");
    expect(toProfileUrl("youtube", "@ashavlogs")).toBe("https://youtube.com/@ashavlogs");
  });

  it("needs a link for Facebook", () => {
    expect(toProfileUrl("facebook", "asha")).toBeNull();
    expect(toProfileUrl("facebook", "https://www.facebook.com/profile.php?id=123&mibextid=x")).toBe(
      "https://facebook.com/profile.php?id=123",
    );
    expect(toProfileUrl("facebook", "m.facebook.com/asha.rai")).toBe("https://m.facebook.com/asha.rai");
  });

  it("cleans pasted links", () => {
    expect(toProfileUrl("instagram", "https://www.instagram.com/asha/?igsh=abc123")).toBe(
      "https://instagram.com/asha",
    );
    expect(toProfileUrl("instagram", "instagram.com/asha")).toBe("https://instagram.com/asha");
  });

  it("rejects a link to the wrong platform", () => {
    expect(toProfileUrl("instagram", "https://tiktok.com/@asha")).toBeNull();
    expect(toProfileUrl("youtube", "https://notyoutube.com/@x")).toBeNull();
    expect(toProfileUrl("instagram", "")).toBeNull();
  });

  it("treats a bare domain as a link, not a handle", () => {
    expect(normalizeProfileUrl("instagram.com")).toBe("https://instagram.com");
    expect(toProfileUrl("instagram", "example.com")).toBeNull();
  });
});

const stateRow = {
  campaign: {
    id: "c1",
    slug: "lucky-lakh",
    name: "Lucky Lakh",
    tagline: null,
    prize_headline: "Prizes worth Rs. 1 Lakh",
    prize_subline: null,
    results_label: null,
    whatsapp_channel_url: "https://whatsapp.com/channel/x",
    rules: ["One entry per person."],
    starts_at: "2026-10-01T00:00:00Z",
    ends_at: "2026-10-21T18:14:59Z",
    required_platforms: { tiktok: "https://tiktok.com/@t", snapchat: "https://snap.com/x", youtube: "https://youtube.com/@y" },
    activities: ["thriftcoins", "reel"],
    status: "live",
    is_open: true,
  },
  entry: null,
  topup: { base_npr: "100", coins: 10000, created_at: "2026-10-03T00:00:00Z" },
  topup_pending: false,
  is_store: false,
};

describe("fetchCampaign", () => {
  it("maps the state and keeps only known platforms, in order", async () => {
    mockRpc.mockResolvedValue({ data: stateRow, error: null });
    const result = await fetchCampaign("lucky-lakh");
    expect(mockRpc).toHaveBeenCalledWith("get_campaign", { p_slug: "lucky-lakh" });
    if (!result.ok) throw new Error("expected ok");
    expect(Object.keys(result.state.campaign.requiredPlatforms)).toEqual(["youtube", "tiktok"]);
    expect(result.state.topup).toEqual({ amountNpr: 100, coins: 10000, createdAt: "2026-10-03T00:00:00Z" });
  });

  it("is not_found for an unknown slug or an unmigrated database", async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    expect(await fetchCampaign("nope")).toEqual({ ok: false, reason: "not_found" });
    mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "missing" } });
    expect(await fetchCampaign("nope")).toEqual({ ok: false, reason: "not_found" });
  });
});

describe("submitCampaignEntry", () => {
  const input = {
    fullName: "Asha Rai",
    whatsapp: "+9779812345678",
    socialLinks: { instagram: "https://instagram.com/asha" },
    activity: "reel" as const,
    reelUrl: "https://instagram.com/reel/abc",
    source: "home_hero:ad1",
  };

  it("sends the entry and returns the code", async () => {
    mockRpc.mockResolvedValue({ data: { ok: true, code: "482913", whatsapp_phone: "+9779812345678" }, error: null });
    expect(await submitCampaignEntry("lucky-lakh", input)).toEqual({
      ok: true,
      code: "482913",
      whatsappPhone: "+9779812345678",
    });
    expect(mockRpc).toHaveBeenCalledWith(
      "submit_campaign_entry",
      expect.objectContaining({ p_slug: "lucky-lakh", p_source: "app:home_hero:ad1", p_activity: "reel" }),
    );
  });

  it("passes server refusals through with the field", async () => {
    mockRpc.mockResolvedValue({ data: { ok: false, error: "invalid_link", field: "instagram" }, error: null });
    const result = await submitCampaignEntry("lucky-lakh", input);
    expect(result).toEqual({ ok: false, error: "invalid_link", field: "instagram" });
    expect(campaignErrorMessage("invalid_link", "instagram")).toContain("Instagram");
  });
});

describe("campaignTimeLabels", () => {
  const campaign = {
    id: "c1",
    slug: "lucky-lakh",
    name: "Lucky Lakh",
    tagline: null,
    prizeHeadline: null,
    prizeSubline: null,
    resultsLabel: null,
    whatsappChannelUrl: null,
    rules: [],
    startsAt: "2026-10-01T00:00:00Z",
    endsAt: "2026-10-21T00:00:00Z",
    requiredPlatforms: {},
    activities: ["reel" as const],
    status: "live" as const,
    isOpen: true,
  };

  it("counts down days while open", () => {
    expect(campaignTimeLabels(campaign, Date.parse("2026-10-11T00:00:00Z")).countdown).toBe("10 days left");
    expect(campaignTimeLabels(campaign, Date.parse("2026-10-20T12:00:00Z")).countdown).toBe("Last day");
  });

  it("says when it opens, and when it's closed", () => {
    expect(campaignTimeLabels(campaign, Date.parse("2026-09-30T00:00:00Z")).countdown).toMatch(/^Opens /);
    expect(campaignTimeLabels(campaign, Date.parse("2026-10-22T00:00:00Z")).countdown).toBe("Entries closed");
    expect(campaignTimeLabels({ ...campaign, status: "ended" }, Date.parse("2026-10-11T00:00:00Z")).countdown).toBe(
      "Entries closed",
    );
  });

  it("stays coming soon until flipped live, even past its planned date", () => {
    const comingSoon = { ...campaign, status: "coming_soon" as const, isOpen: false };
    expect(campaignTimeLabels(comingSoon, Date.parse("2026-09-30T00:00:00Z")).countdown).toMatch(/^Opens /);
    expect(campaignTimeLabels(comingSoon, Date.parse("2026-10-05T00:00:00Z")).countdown).toBe("Opening soon");
    expect(campaignTimeLabels(comingSoon, Date.parse("2026-10-22T00:00:00Z")).countdown).toBe("Entries closed");
  });
});
