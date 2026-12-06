import {
  bestAutoOffer,
  bestAutoOfferForOrder,
  codeBeatsAuto,
  minOrderText,
  offerBadgeText,
  offerInWindow,
  offerPrice,
  productUnitDiscount,
  quoteOfferForOrder,
  roundRupees,
  unitDiscountForPrice,
  type LivePlatformOffer,
  type OfferProduct,
} from "@/lib/platform-offers";

// Same cases as supabase/tests/platform-offers/test.sql (sections A–D, H).

const NOW = new Date("2026-12-04T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const iso = (offsetDays: number) => new Date(NOW.getTime() + offsetDays * DAY).toISOString();

const CLOTHING = "cat-clothing";
const SHOES = "cat-shoes";
const BOOKS = "cat-books";
const JACKETS = "sub-jackets";
const TEES = "sub-tees";
const SNEAKERS = "sub-sneakers";

function offer(over: Partial<LivePlatformOffer> = {}): LivePlatformOffer {
  return {
    id: "o-1",
    name: "Offer",
    discount_type: "percent",
    value: 10,
    max_discount: null,
    min_order: null,
    all_categories: true,
    category_ids: [],
    subcategory_ids: [],
    only_existing_prices: true,
    effective_start: iso(-1),
    ends_at: null,
    campaign_id: null,
    ...over,
  };
}

function product(over: Partial<OfferProduct> = {}): OfferProduct {
  return {
    id: "p-1",
    price: 1000,
    category_id: CLOTHING,
    subcategory_id: JACKETS,
    price_changed_at: iso(-30),
    ...over,
  };
}

const jacket = product({ id: "jacket", price: 1000 });
const tee = product({ id: "tee", price: 250, subcategory_id: TEES });
const sneakers = product({ id: "sneakers", price: 2000, category_id: SHOES, subcategory_id: SNEAKERS });
const cheapJacket = product({ id: "cheap", price: 3 });
const novel = product({ id: "novel", price: 333, category_id: BOOKS, subcategory_id: null });

describe("unitDiscountForPrice (math)", () => {
  const pct = (value: number, max: number | null = null) => ({ discount_type: "percent" as const, value, max_discount: max });
  const fixed = (value: number) => ({ discount_type: "fixed" as const, value, max_discount: null });

  it("percent of the price", () => {
    expect(unitDiscountForPrice(1000, pct(15))).toBe(150);
  });
  it("rounds half up to whole rupees", () => {
    expect(unitDiscountForPrice(250, pct(15))).toBe(38); // 37.5
    expect(unitDiscountForPrice(333, pct(15))).toBe(50); // 49.95
    expect(unitDiscountForPrice(104, pct(10))).toBe(10); // 10.4
    expect(unitDiscountForPrice(105, pct(10))).toBe(11); // 10.5
    expect(unitDiscountForPrice(333, pct(50))).toBe(167); // 166.5
  });
  it("never leaves an item below Rs 1", () => {
    expect(unitDiscountForPrice(3, pct(90))).toBe(2);
    expect(unitDiscountForPrice(150, fixed(200))).toBe(149);
    expect(unitDiscountForPrice(1, fixed(200))).toBe(0);
  });
  it("fixed Rs per unit", () => {
    expect(unitDiscountForPrice(1000, fixed(200))).toBe(200);
  });
  it("max_discount caps a percent offer per unit", () => {
    expect(unitDiscountForPrice(1000, pct(50, 300))).toBe(300);
    expect(unitDiscountForPrice(400, pct(50, 300))).toBe(200);
  });
  it("roundRupees is half up", () => {
    expect(roundRupees(0.5)).toBe(1);
    expect(roundRupees(0.49)).toBe(0);
    expect(roundRupees(166.5)).toBe(167);
  });
});

describe("targeting and the price-gaming guard", () => {
  const clothing = offer({ all_categories: false, category_ids: [CLOTHING] });
  const sneakersOnly = offer({ all_categories: false, subcategory_ids: [SNEAKERS] });

  it("a whole category covers its sub-categories", () => {
    expect(productUnitDiscount(jacket, clothing, NOW)).toBe(100);
  });
  it("a category offer skips other categories", () => {
    expect(productUnitDiscount(sneakers, clothing, NOW)).toBe(0);
  });
  it("a sub-category offer covers only that sub-category", () => {
    expect(productUnitDiscount(sneakers, sneakersOnly, NOW)).toBe(200);
    expect(productUnitDiscount(jacket, sneakersOnly, NOW)).toBe(0);
  });
  it("all categories covers everything", () => {
    expect(productUnitDiscount(novel, offer(), NOW)).toBe(33);
  });
  it("guard: a price set after the offer started doesn't qualify", () => {
    const repriced = product({ price: 1100, price_changed_at: iso(0) });
    expect(productUnitDiscount(repriced, clothing, NOW)).toBe(0);
    expect(productUnitDiscount(repriced, { ...clothing, only_existing_prices: false }, NOW)).toBe(110);
  });
  it("guard: an unknown price date doesn't qualify for a guarded offer", () => {
    expect(productUnitDiscount(product({ price_changed_at: null }), clothing, NOW)).toBe(0);
  });
  it("guard uses the (later) start date", () => {
    const repriced = product({ price: 1100, price_changed_at: iso(-0.5) });
    expect(productUnitDiscount(repriced, { ...clothing, effective_start: iso(-0.25) }, NOW)).toBe(110);
  });
});

describe("window", () => {
  it("not before the start, not after the end", () => {
    expect(offerInWindow(offer({ effective_start: iso(1) }), NOW)).toBe(false);
    expect(offerInWindow(offer({ ends_at: iso(-0.1) }), NOW)).toBe(false);
    expect(offerInWindow(offer({ ends_at: iso(1) }), NOW)).toBe(true);
    expect(productUnitDiscount(jacket, offer({ effective_start: iso(1) }), NOW)).toBe(0);
  });
});

describe("display: bestAutoOffer / offerPrice", () => {
  const a = offer({ id: "a", value: 10 });
  const b = offer({
    id: "b",
    discount_type: "fixed",
    value: 300,
    all_categories: false,
    subcategory_ids: [JACKETS],
    min_order: 500,
  });

  it("picks the biggest discount on this product", () => {
    const best = bestAutoOffer(jacket, [a, b], NOW);
    expect(best?.offer.id).toBe("b");
    expect(best?.salePrice).toBe(700);
    expect(best?.listPrice).toBe(1000);
  });
  it("falls back to the offer that covers the product", () => {
    expect(bestAutoOffer(tee, [a, b], NOW)?.discount).toBe(25);
  });
  it("tie → the offer that started first", () => {
    const early = offer({ id: "z-early", discount_type: "fixed", value: 100, effective_start: iso(-3) });
    const late = offer({ id: "a-late", discount_type: "fixed", value: 100, effective_start: iso(-1) });
    expect(bestAutoOffer(jacket, [late, early], NOW)?.offer.id).toBe("z-early");
  });
  it("no offers / nothing applies → null", () => {
    expect(bestAutoOffer(jacket, [], NOW)).toBeNull();
    expect(bestAutoOffer(jacket, null, NOW)).toBeNull();
    expect(bestAutoOffer(cheapJacket, [a], NOW)).toBeNull(); // 0.3 → 0
  });
  it("offerPrice", () => {
    expect(offerPrice(jacket, b, NOW)).toEqual({ price: 700, discount: 300 });
  });
});

describe("orders: one offer per order", () => {
  const a = offer({ id: "a", value: 10 });
  const b = offer({
    id: "b",
    discount_type: "fixed",
    value: 300,
    all_categories: false,
    subcategory_ids: [JACKETS],
    min_order: 500,
  });

  it("quotes every line", () => {
    const q = quoteOfferForOrder([{ product: jacket, quantity: 2 }], b, NOW);
    expect(q?.totalDiscount).toBe(600);
    expect(q?.lines).toEqual([{ product_id: "jacket", quantity: 2, unit_discount: 300, line_discount: 600 }]);
  });
  it("min order is measured on the full subtotal", () => {
    expect(quoteOfferForOrder([{ product: cheapJacket, quantity: 3 }], b, NOW)).toBeNull();
  });
  it("picks the single offer with the biggest total", () => {
    expect(bestAutoOfferForOrder([{ product: jacket, quantity: 1 }], [a, b], NOW)?.offer.id).toBe("b");
    // jacket + sneakers: A = 100 + 200 = 300, B = 300 → tie, never A + B
    const basket = [
      { product: jacket, quantity: 1 },
      { product: sneakers, quantity: 1 },
    ];
    const best = bestAutoOfferForOrder(basket, [a, b], NOW);
    expect(best?.totalDiscount).toBe(300);
    expect(best?.subtotal).toBe(3000);
  });
  it("nothing applies → null", () => {
    expect(bestAutoOfferForOrder([{ product: cheapJacket, quantity: 1 }], [a, b], NOW)).toBeNull();
  });
});

describe("codes vs the automatic offer", () => {
  it("a code wins only when it gives more; a tie keeps the offer", () => {
    expect(codeBeatsAuto(500, 300)).toBe(true);
    expect(codeBeatsAuto(50, 300)).toBe(false);
    expect(codeBeatsAuto(300, 300)).toBe(false);
    expect(codeBeatsAuto(100, 0)).toBe(true);
  });
});

describe("copy", () => {
  it("badge text", () => {
    expect(offerBadgeText({ discount_type: "percent", value: 15 })).toBe("15% off");
    expect(offerBadgeText({ discount_type: "fixed", value: 200 })).toBe("Rs 200 off");
  });
  it("min order text", () => {
    expect(minOrderText({ min_order: null })).toBeNull();
    expect(minOrderText({ min_order: 500 })).toBe("On orders of Rs 500 or more");
  });
});
