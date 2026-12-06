import {
  campaignCountdownText,
  giveawayOnlyPage,
  mechanicCards,
  offerProductFilter,
  showsGiveaway,
  targetsText,
  toCampaignPage,
  type CampaignPage,
  type CampaignPageOffer,
  type CampaignPageRow,
  type CategoryNames,
} from "../campaign-page";
import { fetchCampaignPage } from "../campaign-page-api";
import * as web from "../../web/src/lib/campaign-page";
import { posterHref } from "../../web/src/lib/posters";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

beforeEach(() => mockRpc.mockReset());

const NOW = Date.parse("2026-12-10T06:00:00Z");
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const iso = (t: number) => new Date(t).toISOString();

const names: CategoryNames = {
  categories: { cat_clothing: "Clothing", cat_shoes: "Shoes", cat_bags: "Bags" },
  subcategories: { sub_jackets: "Jackets" },
};

const offer = (over: Partial<CampaignPageOffer> = {}): CampaignPageOffer => ({
  id: "o1",
  name: "Winter 20",
  mode: "auto",
  code: null,
  discountType: "percent",
  value: 20,
  maxDiscount: null,
  minOrder: null,
  allCategories: false,
  categoryIds: [],
  subcategoryIds: ["sub_jackets"],
  endsAt: null,
  ...over,
});

const page = (over: Partial<CampaignPage> = {}): CampaignPage => ({
  id: "c1",
  slug: "winter-sale",
  name: "Winter Sale",
  summary: null,
  tagline: null,
  posterWideUrl: null,
  posterTileUrl: null,
  startsAt: iso(NOW - DAY),
  endsAt: iso(NOW + 3 * DAY),
  status: "live",
  isLive: true,
  comingSoon: false,
  ended: false,
  hasGiveaway: false,
  coinBoostMultiplier: null,
  offers: [],
  freeDelivery: null,
  ...over,
});

// A get_campaign_page row (migration 073).
const row = (): CampaignPageRow => ({
  campaign: {
    id: "c1",
    slug: "winter-sale",
    name: "Winter Sale",
    summary: "  Jackets and shoes, cheaper all week. ",
    tagline: null,
    poster_wide_url: "https://cdn/wide.jpg",
    poster_tile_url: null,
    starts_at: iso(NOW - DAY),
    ends_at: iso(NOW + 3 * DAY),
    status: "live",
    is_live: true,
    coming_soon: false,
    ended: false,
    has_giveaway: false,
    coin_boost_multiplier: "2",
  },
  offers: [
    {
      id: "o1",
      name: "Winter 20",
      mode: "auto",
      code: null,
      discount_type: "percent",
      value: "20",
      max_discount: "500",
      min_order: null,
      all_categories: false,
      category_ids: ["cat_shoes"],
      subcategory_ids: ["sub_jackets"],
      ends_at: null,
    },
    {
      id: "o2",
      name: "WINTER100",
      mode: "code",
      code: "WINTER100",
      discount_type: "fixed",
      value: 100,
      max_discount: null,
      min_order: "1000",
      all_categories: true,
      category_ids: [],
      subcategory_ids: [],
      ends_at: null,
    },
  ],
  free_delivery: { min_order_amount: "1500", delivery_methods: ["home"], active: true },
});

describe("toCampaignPage", () => {
  it("maps the RPC row, numbers and all", () => {
    const p = toCampaignPage(row());
    expect(p.summary).toBe("Jackets and shoes, cheaper all week.");
    expect(p.posterWideUrl).toBe("https://cdn/wide.jpg");
    expect(p.coinBoostMultiplier).toBe(2);
    expect(p.offers[0]).toMatchObject({ value: 20, maxDiscount: 500, code: null, categoryIds: ["cat_shoes"] });
    expect(p.offers[1]).toMatchObject({ mode: "code", code: "WINTER100", minOrder: 1000, allCategories: true });
    expect(p.freeDelivery).toEqual({ minOrderAmount: 1500, deliveryMethods: ["home"], active: true });
  });

  it("treats a missing or 1x boost as no boost, and null lists as empty", () => {
    const r = row();
    r.campaign.coin_boost_multiplier = null;
    r.offers = null;
    r.free_delivery = null;
    const p = toCampaignPage(r);
    expect(p.coinBoostMultiplier).toBeNull();
    expect(p.offers).toEqual([]);
    expect(p.freeDelivery).toBeNull();
  });
});

describe("campaignCountdownText", () => {
  it("counts down to the end while live", () => {
    expect(campaignCountdownText(page({ endsAt: iso(NOW + 3 * DAY + HOUR) }), NOW)).toBe("Ends in 3 days");
    expect(campaignCountdownText(page({ endsAt: iso(NOW + DAY + HOUR) }), NOW)).toBe("Ends in 1 day");
    expect(campaignCountdownText(page({ endsAt: iso(NOW + 5 * HOUR + 10 * 60 * 1000) }), NOW)).toBe("Ends in 5 hours");
    expect(campaignCountdownText(page({ endsAt: iso(NOW + 20 * 60 * 1000) }), NOW)).toBe("Ends in 20 min");
  });

  it("counts up to the start while coming soon", () => {
    const soon = page({ isLive: false, comingSoon: true, status: "coming_soon", startsAt: iso(NOW + 2 * DAY), endsAt: iso(NOW + 9 * DAY) });
    expect(campaignCountdownText(soon, NOW)).toBe("Starts in 2 days");
    expect(campaignCountdownText({ ...soon, startsAt: iso(NOW - HOUR) }, NOW)).toBe("Starting soon");
  });

  it("says Ended once ended, by status or by the clock", () => {
    expect(campaignCountdownText(page({ ended: true, isLive: false }), NOW)).toBe("Ended");
    expect(campaignCountdownText(page({ endsAt: iso(NOW - 1) }), NOW)).toBe("Ended");
  });
});

describe("targetsText", () => {
  it("names sub-categories, then categories, joined with &", () => {
    expect(targetsText(offer(), names)).toBe("Jackets");
    expect(targetsText(offer({ categoryIds: ["cat_shoes"] }), names)).toBe("Jackets & Shoes");
    expect(targetsText(offer({ categoryIds: ["cat_shoes", "cat_bags"] }), names)).toBe("Jackets, Shoes & Bags");
  });

  it("says everything for all categories, null when nothing is known", () => {
    expect(targetsText(offer({ allCategories: true }), names)).toBe("everything");
    expect(targetsText(offer({ subcategoryIds: ["unknown"] }), names)).toBeNull();
  });
});

describe("mechanicCards", () => {
  it("turns each mechanic into card copy, offers first", () => {
    const cards = mechanicCards(toCampaignPage(row()), names);
    expect(cards.map((c) => c.title)).toEqual([
      "20% off Jackets & Shoes",
      "Rs 100 off everything",
      "Free delivery over Rs 1,500",
      "2× coins on orders",
    ]);
    expect(cards[0].lines).toEqual(["Up to Rs 500 off an item"]);
    expect(cards[1].lines).toEqual(["Use code WINTER100 at checkout", "On orders of Rs 1,000 or more"]);
    expect(cards[2].lines).toEqual(["Home delivery only"]);
    expect(cards.map((c) => c.kind)).toEqual(["offer", "offer", "free_delivery", "coin_boost"]);
  });

  it("free delivery with no minimum on both methods", () => {
    const cards = mechanicCards(page({ freeDelivery: { minOrderAmount: null, deliveryMethods: ["home", "branch"], active: true } }), names);
    expect(cards).toEqual([{ key: "free_delivery", kind: "free_delivery", title: "Free delivery on every order", lines: [] }]);
  });

  it("shows planned extras before the campaign opens, flagged as starting with it", () => {
    const soon = page({
      isLive: false,
      comingSoon: true,
      coinBoostMultiplier: 1.5,
      freeDelivery: { minOrderAmount: 1500, deliveryMethods: ["home", "branch"], active: false },
    });
    const cards = mechanicCards(soon, names);
    expect(cards.map((c) => c.title)).toEqual(["Free delivery over Rs 1,500", "1.5× coins on orders"]);
    expect(cards.every((c) => c.lines.includes("Starts with the campaign"))).toBe(true);
  });

  it("hides a free delivery that is switched off while live, and everything once ended", () => {
    expect(mechanicCards(page({ freeDelivery: { minOrderAmount: null, deliveryMethods: ["home"], active: false } }), names)).toEqual([]);
    expect(mechanicCards({ ...toCampaignPage(row()), ended: true, isLive: false }, names)).toEqual([]);
  });

  it("falls back to the amount alone when the categories aren't loaded", () => {
    const cards = mechanicCards(page({ offers: [offer()] }), { categories: {}, subcategories: {} });
    expect(cards[0].title).toBe("20% off");
  });
});

describe("showsGiveaway", () => {
  it("only for a campaign with a giveaway", () => {
    expect(showsGiveaway(page({ hasGiveaway: true }))).toBe(true);
    expect(showsGiveaway(page({ hasGiveaway: false }))).toBe(false);
    expect(showsGiveaway(null)).toBe(false);
  });

  it("an old server (no 073) gets a giveaway-only page", () => {
    const p = giveawayOnlyPage(
      { id: "c1", slug: "lucky-lakh", name: "Lucky Lakh", tagline: null, startsAt: iso(NOW - DAY), endsAt: iso(NOW + DAY), status: "live", isOpen: true },
      NOW,
    );
    expect(p).toMatchObject({ hasGiveaway: true, isLive: true, ended: false, offers: [], freeDelivery: null });
  });
});

describe("offerProductFilter", () => {
  it("unions the offers' categories and sub-categories", () => {
    expect(offerProductFilter([offer(), offer({ id: "o2", categoryIds: ["cat_shoes"], subcategoryIds: ["sub_jackets"] })])).toEqual({
      all: false,
      categoryIds: ["cat_shoes"],
      subcategoryIds: ["sub_jackets"],
    });
  });

  it("an all-categories offer means every listing; no offers means no grid", () => {
    expect(offerProductFilter([offer(), offer({ allCategories: true })])).toEqual({ all: true, categoryIds: [], subcategoryIds: [] });
    expect(offerProductFilter([])).toBeNull();
    expect(offerProductFilter([offer({ subcategoryIds: [] })])).toBeNull();
  });
});

describe("fetchCampaignPage", () => {
  it("maps a row", async () => {
    mockRpc.mockResolvedValue({ data: row(), error: null });
    const result = await fetchCampaignPage("winter-sale");
    expect(mockRpc).toHaveBeenCalledWith("get_campaign_page", { p_slug: "winter-sale" });
    expect(result.ok && result.page.slug).toBe("winter-sale");
  });

  it("null is not found; a missing function means the server predates 073", async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    expect(await fetchCampaignPage("draft")).toEqual({ ok: false, reason: "not_found" });
    mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "not found" } });
    expect(await fetchCampaignPage("lucky-lakh")).toEqual({ ok: false, reason: "unsupported" });
  });
});

// The website keeps its own copy (web/src/lib/campaign-page.ts) — it has no
// test runner, and the two must say the same thing.
describe("website copy matches the app", () => {
  it("same page, cards, countdown and product filter", () => {
    const appPage = toCampaignPage(row());
    const webPage = web.toCampaignPage(row() as web.CampaignPageRow);
    expect(webPage).toEqual(appPage);
    expect(web.mechanicCards(webPage, names)).toEqual(mechanicCards(appPage, names));
    expect(web.campaignCountdownText(webPage, NOW)).toBe(campaignCountdownText(appPage, NOW));
    expect(web.offerProductFilter(webPage.offers)).toEqual(offerProductFilter(appPage.offers));
    expect(web.showsGiveaway({ hasGiveaway: true })).toBe(true);
  });

  it("a campaign poster on the website opens /campaign/<slug>", () => {
    expect(posterHref({ linkType: "campaign", linkValue: "winter-sale" })).toEqual({ href: "/campaign/winter-sale", external: false });
    expect(posterHref({ linkType: "campaign", linkValue: "../etc" })).toBeNull();
  });
});
