import { checkoutPricing, checkoutTotals, offerPriceLine, payButtonLabel } from "../checkout-totals";

// Step 2, step 3 and the eSewa hand-off all show these numbers. They must
// match what the server charges and awards: create_buyer_cod_order re-prices,
// and award_thriftcoin_for_order (018) pays floor(orders.amount × % / 100).

const offer = (over: Record<string, any> = {}): any => ({
  offerCodeId: "o1",
  code: "RIMA20",
  discountPercent: 20,
  itemsSubtotal: 3000,
  discountAmount: 600,
  discountedItemsTotal: 2400,
  expiresAt: null,
  source: "seller",
  ...over,
});

const base = {
  unitPrice: 1500,
  quantity: 2,
  appliedOffer: null,
  campaign: null,
  coinsPerNpr: 100,
  rewardPercent: { cod: 1, esewa: 2 },
};

describe("checkoutTotals", () => {
  it("adds the delivery fee once a method is picked", () => {
    expect(checkoutTotals({ ...base }).total).toBe(3000);
    expect(checkoutTotals({ ...base, shipping: "home" }).total).toBe(3170);
    expect(checkoutTotals({ ...base, shipping: "branch" }).shippingFee).toBe(120);
  });

  it("applies an offer only while the subtotal matches the validated one", () => {
    const applied = checkoutTotals({ ...base, shipping: "home", payment: "esewa", appliedOffer: offer() });
    expect(applied.discount).toBe(600);
    expect(applied.total).toBe(2570);

    const stale = checkoutTotals({ ...base, quantity: 1, shipping: "home", appliedOffer: offer() });
    expect(stale.discount).toBe(0);
  });

  it("never discounts a coin payment, and prices coins on items + delivery", () => {
    const coins = checkoutTotals({ ...base, shipping: "home", payment: "thriftcoin", appliedOffer: offer() });
    expect(coins.discount).toBe(0);
    expect(coins.coinCost).toBe(317000);
    expect(coins.coinsEarned).toBe(0);
  });

  it("earns coins on what was paid, at the method's rate", () => {
    expect(checkoutTotals({ ...base, shipping: "home", payment: "esewa" }).coinsEarned).toBe(63);
    expect(checkoutTotals({ ...base, shipping: "home", payment: "cod" }).coinsEarned).toBe(31);
  });

  it("waives delivery under a campaign that covers the method", () => {
    const campaign: any = { campaignId: "c", name: "Free", description: null, minOrderAmount: null, deliveryMethods: ["home"], endsAt: null };
    const free = checkoutTotals({ ...base, shipping: "home", campaign });
    expect(free.shippingFee).toBe(0);
    expect(free.deliveryDiscount).toBe(170);
    expect(free.total).toBe(3000);
  });
});

describe("payButtonLabel", () => {
  it("names the action for each method", () => {
    expect(payButtonLabel("esewa", "Rs 2,870")).toBe("Pay Rs 2,870");
    expect(payButtonLabel("cod", "Rs 3,170")).toBe("Place order · Rs 3,170");
    expect(payButtonLabel("thriftcoin", "Rs 3,170")).toBe("Place order with Thrift Coins");
  });
});

describe("checkoutPricing", () => {
  it("is the list price, quantity and code as chosen without an accepted offer", () => {
    const code = offer();
    expect(checkoutPricing({ listPrice: 1500, quantity: 2, appliedOffer: code, priceOffer: null })).toEqual({
      unitPrice: 1500,
      quantity: 2,
      appliedOffer: code,
    });
  });

  it("charges the offer price for one piece and drops any discount code", () => {
    expect(checkoutPricing({ listPrice: 100, quantity: 3, appliedOffer: offer(), priceOffer: { unitPrice: 90 } })).toEqual({
      unitPrice: 90,
      quantity: 1,
      appliedOffer: null,
    });
  });

  it("feeds checkoutTotals so the total uses the offer price", () => {
    const pricing = checkoutPricing({ listPrice: 100, quantity: 1, appliedOffer: offer(), priceOffer: { unitPrice: 90 } });
    const totals = checkoutTotals({ ...base, ...pricing, shipping: "home", payment: "esewa" });
    expect(totals.subtotal).toBe(90);
    expect(totals.discount).toBe(0);
    expect(totals.total).toBe(260);
  });
});

describe("offerPriceLine", () => {
  it("shows the list price next to a lower offer price", () => {
    expect(offerPriceLine(90, 100)).toBe("Offer price Rs 90 (list Rs 100)");
    expect(offerPriceLine(1200, 1500)).toBe("Offer price Rs 1,200 (list Rs 1,500)");
  });

  it("leaves the list price out when it isn't higher", () => {
    expect(offerPriceLine(90, 90)).toBe("Offer price Rs 90");
  });
});
