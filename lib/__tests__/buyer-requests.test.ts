import {
  attributeChips,
  budgetLabel,
  canWithdraw,
  isOfferableListing,
  parseOfferedPrice,
  timeLeftLabel,
} from "../buyer-requests";

// lib/buyer-requests pulls in the Supabase client; only its pure helpers are used here.
jest.mock("../supabase", () => ({ supabase: {} }));

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 8, 17, 12, 0, 0).getTime();

describe("budgetLabel", () => {
  it("shows a range, a ceiling, or an open budget", () => {
    expect(budgetLabel({ budget_min: 1000, budget_max: 3000, open_to_offers: false })).toBe("Rs 1,000 – Rs 3,000");
    expect(budgetLabel({ budget_min: null, budget_max: 2500, open_to_offers: false })).toBe("Up to Rs 2,500");
    expect(budgetLabel({ budget_min: null, budget_max: null, open_to_offers: true })).toBe("Open to offers");
  });

  it("says when the buyer is open to offers on top of a ceiling", () => {
    expect(budgetLabel({ budget_min: null, budget_max: 2500, open_to_offers: true })).toBe("Up to Rs 2,500 · open to offers");
  });
});

describe("timeLeftLabel", () => {
  it("counts whole days, rounding up", () => {
    expect(timeLeftLabel(new Date(NOW + 5 * DAY - 1000).toISOString(), NOW)).toBe("5 days left");
    expect(timeLeftLabel(new Date(NOW + 2 * DAY).toISOString(), NOW)).toBe("2 days left");
  });

  it("reads the last day as ending today, and a lapsed one as null", () => {
    expect(timeLeftLabel(new Date(NOW + 3 * 60 * 60 * 1000).toISOString(), NOW)).toBe("Ends today");
    expect(timeLeftLabel(new Date(NOW - 1000).toISOString(), NOW)).toBeNull();
    expect(timeLeftLabel("not a date", NOW)).toBeNull();
  });
});

describe("attributeChips", () => {
  it("lists only what the buyer gave", () => {
    expect(attributeChips({ size: "M", colour: "Black" })).toEqual(["Size M", "Black"]);
    expect(attributeChips(null)).toEqual([]);
  });
});

describe("parseOfferedPrice", () => {
  it("treats empty as the listing price and rejects nonsense", () => {
    expect(parseOfferedPrice("")).toBeNull();
    expect(parseOfferedPrice(" 1,200 ")).toBe(1200);
    expect(parseOfferedPrice("0")).toBe("invalid");
    expect(parseOfferedPrice("99999999999")).toBe("invalid");
  });
});

describe("canWithdraw", () => {
  it("allows taking a response back only before the buyer is told", () => {
    expect(canWithdraw("pending")).toBe(true);
    expect(canWithdraw("approved")).toBe(true);
    expect(canWithdraw("sent_to_buyer")).toBe(false);
    expect(canWithdraw("rejected")).toBe(false);
  });
});

describe("isOfferableListing", () => {
  const live = { is_active: true, status: "available", availability_count: 2, verification_status: "verified" };

  it("allows a live, approved listing that is in stock", () => {
    expect(isOfferableListing(live)).toBe(true);
  });

  it("refuses what respond_to_buyer_request refuses", () => {
    // Sold out but still marked available — the products_unavailable case.
    expect(isOfferableListing({ ...live, availability_count: 0 })).toBe(false);
    expect(isOfferableListing({ ...live, is_active: false })).toBe(false);
    expect(isOfferableListing({ ...live, status: "out_of_stock" })).toBe(false);
    expect(isOfferableListing({ ...live, verification_status: "pending" })).toBe(false);
    expect(isOfferableListing({ ...live, verification_status: "rejected" })).toBe(false);
  });
});
