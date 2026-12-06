import { priceDisplay, productDiscount } from "../product-discount";

describe("productDiscount", () => {
  it("returns the original price and the rounded percent off", () => {
    expect(productDiscount({ original_price: 1000 }, 450)).toEqual({ originalPrice: 1000, percent: 55 });
  });

  it("reads a typed-in string, commas and currency included", () => {
    expect(productDiscount({ original_price: "Rs 1,000" }, 450)).toEqual({ originalPrice: 1000, percent: 55 });
  });

  it("shows nothing when there is no original price", () => {
    expect(productDiscount(null, 450)).toBeNull();
    expect(productDiscount({}, 450)).toBeNull();
    expect(productDiscount({ original_price: "" }, 450)).toBeNull();
    expect(productDiscount({ original_price: "n/a" }, 450)).toBeNull();
  });

  it("shows nothing when the original isn't higher than the listed price", () => {
    expect(productDiscount({ original_price: 450 }, 450)).toBeNull();
    expect(productDiscount({ original_price: 300 }, 450)).toBeNull();
  });

  it("shows nothing when the saving rounds to 0%", () => {
    // A "-0%" pill next to a struck price reads as a bug, not a deal.
    expect(productDiscount({ original_price: 1000 }, 998)).toBeNull();
  });
});

// One strike-through at most: a live Thriftverse offer wins over the seller's
// "original price" deal; otherwise the deal shows as before.
describe("priceDisplay", () => {
  const deal = { originalPrice: 1000, percent: 55 };
  const sale = { salePrice: 383, listPrice: 450, badge: "15% off" };

  it("shows the Thriftverse offer price against the list price", () => {
    expect(priceDisplay(450, deal, sale)).toEqual({ price: 383, was: 450, badge: "15% off", thriftverseOffer: true });
    expect(priceDisplay(450, null, sale)).toEqual({ price: 383, was: 450, badge: "15% off", thriftverseOffer: true });
  });

  it("falls back to the seller's deal without an offer", () => {
    expect(priceDisplay(450, deal, null)).toEqual({ price: 450, was: 1000, badge: "-55%", thriftverseOffer: false });
  });

  it("shows the plain price with neither", () => {
    expect(priceDisplay(450, null, null)).toEqual({ price: 450, was: null, badge: null, thriftverseOffer: false });
  });

  it("ignores an offer that takes nothing off", () => {
    expect(priceDisplay(450, null, { salePrice: 450, listPrice: 450, badge: "Rs 0 off" }).thriftverseOffer).toBe(false);
  });
});
