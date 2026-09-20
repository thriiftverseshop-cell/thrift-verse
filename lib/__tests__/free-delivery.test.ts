import {
  amountToUnlockFreeDelivery,
  freeDeliveryApplies,
  freeDeliveryAvailable,
  freeDeliveryBadge,
  quoteDelivery,
} from "../free-delivery";
import { SHIPPING_FEES } from "../validations/checkout";

// These rules are a client-side mirror of resolve_free_delivery_for_checkout()
// and lock_free_delivery_for_order() (migrations 040 / 042). The tests below
// pin the behaviours those functions define, so a change on either side that
// silently quotes a buyer a price the server won't honour fails here.

const campaign = (over: Record<string, any> = {}): any => ({
  campaignId: "c1",
  name: "Dashain Free Delivery",
  description: null,
  minOrderAmount: null,
  deliveryMethods: ["home", "branch"],
  endsAt: null,
  ...over,
});

describe("freeDeliveryApplies", () => {
  it("is false with no running campaign", () => {
    expect(freeDeliveryApplies(null, "home", 5000)).toBe(false);
  });

  it("covers only the methods the campaign lists", () => {
    const branchOnly = campaign({ deliveryMethods: ["branch"] });
    expect(freeDeliveryApplies(branchOnly, "branch", 1000)).toBe(true);
    expect(freeDeliveryApplies(branchOnly, "home", 1000)).toBe(false);
  });

  it("requires the minimum order, measured on the item subtotal", () => {
    const min = campaign({ minOrderAmount: 2000 });
    expect(freeDeliveryApplies(min, "home", 1999)).toBe(false);
    expect(freeDeliveryApplies(min, "home", 2000)).toBe(true);
    expect(freeDeliveryApplies(min, "home", 2001)).toBe(true);
  });

  it("applies to everything when both filters are unset", () => {
    expect(freeDeliveryApplies(campaign(), "home", 1)).toBe(true);
    expect(freeDeliveryApplies(campaign(), "branch", 1)).toBe(true);
  });
});

describe("quoteDelivery", () => {
  it("quotes nothing before a delivery method is chosen", () => {
    const q = quoteDelivery(campaign(), undefined, 5000);
    expect(q).toEqual({
      payableShippingFee: 0,
      deliveryDiscountAmount: 0,
      isFree: false,
    });
  });

  it("charges the list fee when no campaign applies", () => {
    const q = quoteDelivery(null, "home", 5000);
    expect(q.payableShippingFee).toBe(SHIPPING_FEES.home);
    expect(q.deliveryDiscountAmount).toBe(0);
    expect(q.isFree).toBe(false);
  });

  it("waives the fee and books it as the platform's cost when covered", () => {
    const q = quoteDelivery(campaign(), "home", 5000);
    expect(q.payableShippingFee).toBe(0);
    expect(q.deliveryDiscountAmount).toBe(SHIPPING_FEES.home);
    expect(q.isFree).toBe(true);
  });

  it("discounts each method by its own fee, not a flat amount", () => {
    expect(quoteDelivery(campaign(), "branch", 5000).deliveryDiscountAmount).toBe(
      SHIPPING_FEES.branch,
    );
    expect(quoteDelivery(campaign(), "home", 5000).deliveryDiscountAmount).toBe(
      SHIPPING_FEES.home,
    );
  });

  it("charges the list fee for a method the campaign does not cover", () => {
    const branchOnly = campaign({ deliveryMethods: ["branch"] });
    expect(quoteDelivery(branchOnly, "home", 5000).payableShippingFee).toBe(
      SHIPPING_FEES.home,
    );
  });

  it("charges the list fee below the campaign minimum", () => {
    const min = campaign({ minOrderAmount: 2000 });
    expect(quoteDelivery(min, "home", 1500).payableShippingFee).toBe(
      SHIPPING_FEES.home,
    );
    expect(quoteDelivery(min, "home", 2500).payableShippingFee).toBe(0);
  });
});

describe("freeDeliveryAvailable", () => {
  it("is true when any single covered method qualifies", () => {
    const branchOnly = campaign({ deliveryMethods: ["branch"] });
    expect(freeDeliveryAvailable(branchOnly, 5000)).toBe(true);
  });

  it("is false when the basket is under the minimum for every method", () => {
    const min = campaign({ minOrderAmount: 2000 });
    expect(freeDeliveryAvailable(min, 1999)).toBe(false);
    expect(freeDeliveryAvailable(min, 2000)).toBe(true);
  });

  it("is false with no campaign", () => {
    expect(freeDeliveryAvailable(null, 99999)).toBe(false);
  });
});

describe("amountToUnlockFreeDelivery", () => {
  it("is 0 when there is no campaign or no minimum", () => {
    expect(amountToUnlockFreeDelivery(null, 100)).toBe(0);
    expect(amountToUnlockFreeDelivery(campaign(), 100)).toBe(0);
  });

  it("is the shortfall, rounded up to whole rupees", () => {
    const min = campaign({ minOrderAmount: 2000 });
    expect(amountToUnlockFreeDelivery(min, 1500)).toBe(500);
    expect(amountToUnlockFreeDelivery(min, 1999.25)).toBe(1);
  });

  it("is 0 once the basket already qualifies", () => {
    const min = campaign({ minOrderAmount: 2000 });
    expect(amountToUnlockFreeDelivery(min, 2000)).toBe(0);
    expect(amountToUnlockFreeDelivery(min, 5000)).toBe(0);
  });
});

describe("freeDeliveryBadge", () => {
  it("says nothing when no campaign is running", () => {
    expect(freeDeliveryBadge(null, 5000)).toBeNull();
  });

  it("claims the badge outright when the item qualifies alone", () => {
    expect(freeDeliveryBadge(campaign(), 500)).toEqual({
      qualifies: true,
      minOrderAmount: null,
    });
  });

  it("quotes the threshold instead of going silent below the minimum", () => {
    // The regression this guards: a NPR 1,000 minimum made every cheaper card
    // render nothing at all, so most of the catalogue never mentioned the
    // campaign.
    const min = campaign({ minOrderAmount: 1000 });
    expect(freeDeliveryBadge(min, 500)).toEqual({
      qualifies: false,
      minOrderAmount: 1000,
    });
  });

  it("switches to the earned badge once the item clears the minimum", () => {
    const min = campaign({ minOrderAmount: 1000 });
    expect(freeDeliveryBadge(min, 1000)?.qualifies).toBe(true);
    expect(freeDeliveryBadge(min, 2500)?.qualifies).toBe(true);
  });

  it("never promises free delivery it cannot back up", () => {
    // No minimum to quote and still not qualifying means no covered method —
    // there is nothing honest to put on the card.
    const noMethods = campaign({ deliveryMethods: [], minOrderAmount: null });
    expect(freeDeliveryBadge(noMethods, 5000)).toBeNull();
  });
});
