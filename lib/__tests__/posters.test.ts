import { fetchPosters, posterTarget, toPoster, type Poster, type PosterRow } from "../posters";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

// Rows as get_posters (migration 070) returns them.
const row = (over: Partial<PosterRow> = {}): PosterRow => ({
  id: "a1",
  source: "ad",
  title: "Dashain sale",
  image_url: "https://cdn.example.com/a1.jpg",
  link_type: "none",
  link_value: null,
  coming_soon: false,
  ...over,
});

const poster = (link: Poster["link"], over: Partial<Poster> = {}): Poster => ({
  id: "a1",
  source: "ad",
  title: "Dashain sale",
  imageUrl: "https://cdn.example.com/a1.jpg",
  link,
  comingSoon: false,
  ...over,
});

describe("toPoster", () => {
  it("maps a row to a poster", () => {
    expect(toPoster(row({ link_type: "route", link_value: "/thriftcoin/buy" }))).toEqual({
      id: "a1",
      source: "ad",
      title: "Dashain sale",
      imageUrl: "https://cdn.example.com/a1.jpg",
      link: { type: "route", value: "/thriftcoin/buy" },
      comingSoon: false,
    });
  });

  it("keeps a coming-soon campaign's slug and flag", () => {
    expect(toPoster(row({ id: "c1", source: "campaign", link_type: "campaign", link_value: "lucky-lakh", coming_soon: true }))).toMatchObject({
      source: "campaign",
      link: { type: "campaign", value: "lucky-lakh" },
      comingSoon: true,
    });
  });

  it("skips rows it can't draw", () => {
    expect(toPoster(row({ image_url: null }))).toBeNull();
    expect(toPoster(row({ image_url: "" }))).toBeNull();
    expect(toPoster(row({ source: "admob" }))).toBeNull();
  });

  it("treats an unknown or empty link as no link", () => {
    expect(toPoster(row({ link_type: "teleport", link_value: "x" }))?.link).toEqual({ type: "none", value: null });
    expect(toPoster(row({ link_type: "route", link_value: "  " }))?.link).toEqual({ type: "none", value: null });
    expect(toPoster(row({ link_type: null, link_value: null }))?.link).toEqual({ type: "none", value: null });
  });
});

describe("posterTarget", () => {
  it("opens a campaign with the poster as its source", () => {
    const campaign = poster({ type: "campaign", value: "lucky-lakh" }, { id: "c1", source: "campaign" });
    expect(posterTarget(campaign, "app_home")).toEqual({ kind: "route", href: "/campaign/lucky-lakh?src=app_home%3Ac1" });
    expect(posterTarget(campaign, "store_home")).toEqual({ kind: "route", href: "/campaign/lucky-lakh?src=store_home%3Ac1" });
  });

  it("refuses a malformed campaign slug", () => {
    expect(posterTarget(poster({ type: "campaign", value: "Lucky Lakh!" }), "app_home")).toBeNull();
  });

  it("accepts in-app paths but not protocol-relative ones", () => {
    expect(posterTarget(poster({ type: "route", value: "/thriftcoin/buy" }), "app_home")).toEqual({ kind: "route", href: "/thriftcoin/buy" });
    expect(posterTarget(poster({ type: "route", value: "//evil.com" }), "app_home")).toBeNull();
    expect(posterTarget(poster({ type: "route", value: "thriftcoin" }), "app_home")).toBeNull();
  });

  it("opens only https websites", () => {
    expect(posterTarget(poster({ type: "external_url", value: "https://brand.com" }), "app_home")).toEqual({ kind: "web", url: "https://brand.com" });
    expect(posterTarget(poster({ type: "external_url", value: "http://brand.com" }), "app_home")).toBeNull();
    expect(posterTarget(poster({ type: "external_url", value: "javascript:alert(1)" }), "app_home")).toBeNull();
  });

  it("still opens older ads' products, stores, reels and categories", () => {
    expect(posterTarget(poster({ type: "product", value: "p1" }), "app_home")).toEqual({ kind: "route", href: "/product/p1" });
    expect(posterTarget(poster({ type: "store", value: "s 1" }), "app_home")).toEqual({ kind: "route", href: "/store/s%201" });
    expect(posterTarget(poster({ type: "reel", value: "r1" }), "app_home")).toEqual({ kind: "route", href: "/reel/r1" });
    expect(posterTarget(poster({ type: "category", value: "Shoes" }), "app_home")).toEqual({ kind: "explore", category: "Shoes" });
  });

  it("goes nowhere without a link", () => {
    expect(posterTarget(poster({ type: "none", value: null }), "app_home")).toBeNull();
  });
});

describe("fetchPosters", () => {
  beforeEach(() => mockRpc.mockReset());

  it("asks get_posters for the spot and drops rows without an image", async () => {
    mockRpc.mockResolvedValue({
      data: [row({ id: "c1", source: "campaign", link_type: "campaign", link_value: "lucky-lakh" }), row({ id: "a2", image_url: null }), row()],
      error: null,
    });
    const list = await fetchPosters("store_home");
    expect(mockRpc).toHaveBeenCalledWith("get_posters", { p_spot: "store_home" });
    expect(list.map((p) => p.id)).toEqual(["c1", "a1"]);
  });

  it("returns nothing before migration 070, without logging an error", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "not found" } });
    expect(await fetchPosters("app_home")).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("never throws", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    mockRpc.mockRejectedValue(new Error("boom"));
    expect(await fetchPosters("app_home")).toEqual([]);
    mockRpc.mockResolvedValue({ data: null, error: { code: "500", message: "db down" } });
    expect(await fetchPosters("app_home")).toEqual([]);
    spy.mockRestore();
  });
});
