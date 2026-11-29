import { openToOffersHint } from "../accepts-offers";

describe("openToOffersHint", () => {
  it("names the lowest offer, half the price rounded up", () => {
    expect(openToOffersHint(100)).toBe("Buyers can offer down to Rs 50 (50%). You accept, counter or decline.");
    expect(openToOffersHint(99)).toBe("Buyers can offer down to Rs 50 (50%). You accept, counter or decline.");
    expect(openToOffersHint("2,500")).toBe("Buyers can offer down to Rs 1,250 (50%). You accept, counter or decline.");
  });

  it("falls back to 50% of your price without a usable price", () => {
    const fallback = "Buyers can offer down to 50% of your price. You accept, counter or decline.";
    expect(openToOffersHint(undefined)).toBe(fallback);
    expect(openToOffersHint("")).toBe(fallback);
    expect(openToOffersHint("abc")).toBe(fallback);
    expect(openToOffersHint(0)).toBe(fallback);
  });
});
