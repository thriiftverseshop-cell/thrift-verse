import {
  allowedActions,
  amountProblem,
  cleanAmountInput,
  closedReasonText,
  isOfferGoneError,
  maxOfferAmount,
  minOfferAmount,
  offerErrorMessage,
  quickPickAmounts,
  timeLeftLabel,
  turnLabel,
  type PriceOfferState,
} from "@/lib/price-offer-rules";

const state = (over: Partial<PriceOfferState>): PriceOfferState => ({
  status: "pending_seller",
  buyerCountered: false,
  sellerCountered: false,
  ...over,
});

describe("offer limits", () => {
  it("lowest offer is 50% rounded up to whole rupees", () => {
    expect(minOfferAmount(100)).toBe(50);
    expect(minOfferAmount(99)).toBe(50);
    expect(minOfferAmount(1)).toBe(1);
  });

  it("highest offer is just below the list price", () => {
    expect(maxOfferAmount(100)).toBe(99);
    expect(maxOfferAmount(99.5)).toBe(99);
  });

  it("validates typed amounts", () => {
    expect(amountProblem("", 100)).toBe("empty");
    expect(amountProblem("90.5", 100)).toBe("not_whole");
    expect(amountProblem("49", 100)).toBe("too_low");
    expect(amountProblem("100", 100)).toBe("too_high");
    expect(amountProblem("50", 100)).toBeNull();
    expect(amountProblem("1,050", 2000)).toBeNull();
  });

  it("keeps digits only as you type", () => {
    expect(cleanAmountInput("Rs 0090")).toBe("90");
    expect(cleanAmountInput("1,2a3")).toBe("123");
    expect(cleanAmountInput("0")).toBe("0");
  });

  it("quick picks stay inside the limits", () => {
    expect(quickPickAmounts(1000)).toEqual([900, 800, 700]);
    // 90% of 2 rounds to 2 = the list price, so it's dropped.
    expect(quickPickAmounts(2)).toEqual([1]);
  });
});

describe("allowedActions — the agreed flow", () => {
  it("seller's first reply: reject, counter or accept", () => {
    expect(allowedActions(state({}), "seller")).toEqual(["reject", "counter", "accept"]);
  });

  it("buyer waiting on the seller can only withdraw", () => {
    expect(allowedActions(state({}), "buyer")).toEqual(["withdraw"]);
  });

  it("after a seller counter the buyer may counter once", () => {
    const s = state({ status: "pending_buyer", sellerCountered: true });
    expect(allowedActions(s, "buyer")).toEqual(["reject", "counter", "accept"]);
    expect(allowedActions(s, "seller")).toEqual([]);
  });

  it("after the buyer's counter the seller can only accept or reject", () => {
    const s = state({ status: "pending_seller", sellerCountered: true, buyerCountered: true });
    expect(allowedActions(s, "seller")).toEqual(["reject", "accept"]);
    expect(allowedActions(s, "buyer")).toEqual(["withdraw"]);
  });

  it("an accepted deal gives the buyer a buy button and the seller nothing", () => {
    const s = state({ status: "accepted" });
    expect(allowedActions(s, "buyer")).toEqual(["buy"]);
    expect(allowedActions(s, "seller")).toEqual([]);
  });

  it.each(["rejected", "expired", "withdrawn", "closed", "used"] as const)(
    "%s is final for both sides",
    (status) => {
      expect(allowedActions(state({ status }), "buyer")).toEqual([]);
      expect(allowedActions(state({ status }), "seller")).toEqual([]);
    },
  );
});

describe("labels", () => {
  it("says whose turn it is", () => {
    expect(turnLabel(state({}), "seller")).toBe("Your turn");
    expect(turnLabel(state({}), "buyer")).toBe("Waiting for seller");
    expect(turnLabel(state({ status: "pending_buyer" }), "buyer")).toBe("Your turn");
  });

  it("explains closed offers", () => {
    expect(closedReasonText("sold_out")).toBe("The item sold out.");
    expect(closedReasonText(null)).toBe("This offer is closed.");
  });

  it("counts down", () => {
    const now = Date.parse("2026-11-24T00:00:00Z");
    expect(timeLeftLabel("2026-11-25T23:00:00Z", now)).toBe("47h");
    expect(timeLeftLabel("2026-11-24T05:30:00Z", now)).toBe("5h 30m");
    expect(timeLeftLabel("2026-11-24T00:12:00Z", now)).toBe("12m");
    expect(timeLeftLabel("2026-11-24T00:00:30Z", now)).toBe("under 1m");
    expect(timeLeftLabel("2026-11-23T23:00:00Z", now)).toBeNull();
    expect(timeLeftLabel(null, now)).toBeNull();
  });
});

describe("server errors", () => {
  it("maps tokens to friendly text and hides raw errors", () => {
    expect(offerErrorMessage(new Error("OFFER_TOO_LOW"))).toMatch(/50%/);
    expect(offerErrorMessage({ message: "OFFER_EXPIRED" })).toMatch(/full price/);
    expect(offerErrorMessage(new Error('duplicate key value violates "x"'))).toBe(
      "Something went wrong. Please try again.",
    );
  });

  it("knows when a deal can no longer be used", () => {
    expect(isOfferGoneError(new Error("OFFER_EXPIRED"))).toBe(true);
    expect(isOfferGoneError(new Error("PRODUCT_UNAVAILABLE"))).toBe(true);
    expect(isOfferGoneError(new Error("OFFER_CODE_NOT_ALLOWED"))).toBe(false);
  });
});
