import { productDiscount } from "../product-discount";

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
