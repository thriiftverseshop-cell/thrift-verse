import { closestDurationHours, isExpired, validateOfferCode } from "../offer-code";

// A seller's code can discount at most 90% so the platform's 5% commission
// survives, and reopening the screen must land on the duration they chose.

describe("validateOfferCode", () => {
  it("accepts a normal code", () => {
    expect(validateOfferCode("RIMA20", "20")).toEqual({ code: "", discount: "" });
  });

  it("rejects short codes, odd characters and out-of-range discounts", () => {
    expect(validateOfferCode("AB", "20").code).toContain("4–24");
    expect(validateOfferCode("RIMA 20", "20").code).toContain("4–24");
    expect(validateOfferCode("RIMA20", "0").discount).toContain("between 1%");
    expect(validateOfferCode("RIMA20", "95").discount).toContain("between 1%");
  });
});

describe("closestDurationHours", () => {
  const now = new Date("2026-09-16T10:00:00").getTime();

  it("snaps back to the chip the seller picked", () => {
    expect(closestDurationHours("2026-09-17T10:00:00", now)).toBe(24);
    expect(closestDurationHours("2026-09-23T10:00:00", now)).toBe(168);
  });

  it("falls back to the shortest once it has run out", () => {
    expect(closestDurationHours("2026-09-15T10:00:00", now)).toBe(24);
  });
});

describe("isExpired", () => {
  it("knows a live code from a dead one", () => {
    const now = new Date("2026-09-16T10:00:00").getTime();
    expect(isExpired("2026-09-17T10:00:00", now)).toBe(false);
    expect(isExpired("2026-09-15T10:00:00", now)).toBe(true);
    expect(isExpired(null, now)).toBe(false);
  });
});
