import { buildPromoSlides } from "@/components/buyer-home/HomePromoBanner/buildPromoSlides";
import { adTarget, fetchLiveAds, type LiveAd } from "../ads";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

// Rows as get_live_ads (migration 050) returns them.
const row = (over: Record<string, unknown> = {}) => ({
  id: "a1",
  kind: "offer",
  style: "ticket",
  advertiser_name: null,
  label: "Dashain",
  eyebrow: null,
  headline: "50% ",
  highlight: "OFF",
  cta_label: "Shop now →",
  caption: null,
  creative: null,
  alt_text: null,
  destination_type: "none",
  destination_value: null,
  ...over,
});

describe("adTarget", () => {
  it("routes listings, stores and reels in the app", () => {
    expect(adTarget({ type: "product", value: "p1" })).toEqual({ kind: "route", href: "/product/p1" });
    expect(adTarget({ type: "store", value: "s1" })).toEqual({ kind: "route", href: "/store/s1" });
    expect(adTarget({ type: "reel", value: "r1" })).toEqual({ kind: "route", href: "/reel/r1" });
  });

  it("opens Explore only for categories Explore knows", () => {
    expect(adTarget({ type: "category", value: "Shoes" })).toEqual({ kind: "explore", category: "Shoes" });
    expect(adTarget({ type: "category", value: "Cars" })).toBeNull();
  });

  it("accepts in-app paths but not protocol-relative ones", () => {
    expect(adTarget({ type: "route", value: "/thriftcoin/buy" })).toEqual({ kind: "route", href: "/thriftcoin/buy" });
    expect(adTarget({ type: "route", value: "//evil.com" })).toBeNull();
    expect(adTarget({ type: "route", value: "thriftcoin" })).toBeNull();
  });

  it("opens only https websites", () => {
    expect(adTarget({ type: "external_url", value: "https://brand.com" })).toEqual({ kind: "web", url: "https://brand.com" });
    expect(adTarget({ type: "external_url", value: "http://brand.com" })).toBeNull();
    expect(adTarget({ type: "external_url", value: "javascript:alert(1)" })).toBeNull();
  });

  it("opens a campaign by its slug, and only a well-formed one", () => {
    expect(adTarget({ type: "campaign", value: "lucky-lakh" })).toEqual({
      kind: "route",
      href: "/campaign/lucky-lakh",
    });
    expect(adTarget({ type: "campaign", value: "../settings" })).toBeNull();
    expect(adTarget({ type: "campaign", value: "Lucky Lakh" })).toBeNull();
  });

  it("is null for an ad that goes nowhere", () => {
    expect(adTarget({ type: "none", value: null })).toBeNull();
  });
});

describe("fetchLiveAds", () => {
  it("maps ticket and image rows, and marks sponsored ads", async () => {
    mockRpc.mockResolvedValueOnce({
      data: [
        row(),
        row({
          id: "a2",
          kind: "sponsored",
          style: "image",
          label: null,
          headline: null,
          cta_label: null,
          creative: { url: "https://cdn/x.jpg", width: 1080, height: 360 },
          alt_text: "Sneakers 30% off",
          destination_type: "external_url",
          destination_value: "https://brand.com",
        }),
      ],
      error: null,
    });

    const ads = await fetchLiveAds("home_hero", false);

    expect(mockRpc).toHaveBeenCalledWith("get_live_ads", { p_placement: "home_hero", p_is_guest: false });
    expect(ads.map((ad) => [ad.id, ad.style, ad.sponsored])).toEqual([
      ["a1", "ticket", false],
      ["a2", "image", true],
    ]);
    expect(ads[1].destination).toEqual({ type: "external_url", value: "https://brand.com" });
  });

  it("drops rows it can't draw", async () => {
    mockRpc.mockResolvedValueOnce({
      data: [row({ id: "no-copy", headline: null }), row({ id: "no-crop", style: "image", creative: null })],
      error: null,
    });
    expect(await fetchLiveAds("home_hero", true)).toEqual([]);
  });

  it("treats a database without migration 050 as no ads", async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "not found" } });
    expect(await fetchLiveAds("explore_top", false)).toEqual([]);
  });
});

describe("buildPromoSlides", () => {
  const ad = { id: "a1", style: "ticket" } as LiveAd;

  it("puts admin ads first, then free delivery, then coins", () => {
    const campaign = { name: "Dashain", minOrderAmount: null } as never;
    expect(buildPromoSlides(campaign, 120, [ad]).map((s) => s.id)).toEqual(["ad:a1", "free-delivery", "coins"]);
  });

  it("keeps the coins slide when there are no ads or campaign", () => {
    expect(buildPromoSlides(null, null).map((s) => s.id)).toEqual(["coins"]);
  });
});
