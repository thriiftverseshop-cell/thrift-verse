import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAnalyticsContext, track } from "../events";
import { resetPurchaseMemoryForTests, trackPurchase, type PurchaseInput } from "../purchase";
import { captureReferralFromUrl, REFERRAL_WINDOW_MS } from "../referral";

jest.mock("../events", () => ({
  ...jest.requireActual("../events"),
  track: jest.fn(),
}));

const CREATOR = "0b7c6a4e-1f2d-4c3b-9a8e-7d6c5b4a3f21";
const order: PurchaseInput = {
  orderId: "o1",
  productIds: ["p1"],
  sellerId: "s1",
  value: 2650,
  quantity: 1,
  paymentMethod: "cod",
  category: "Clothing",
  brand: "Levi's",
};
const names = () => (track as jest.Mock).mock.calls.map(([name]) => name);

beforeEach(() => {
  resetPurchaseMemoryForTests();
  setAnalyticsContext({ userId: "buyer-1" });
});

describe("trackPurchase", () => {
  it("tracks the order with its id as transaction_id, in rupees", async () => {
    expect(await trackPurchase(order)).toBe(true);
    expect((track as jest.Mock).mock.calls[0]).toEqual([
      "order_placed",
      {
        order_id: "o1",
        transaction_id: "o1",
        item_ids: "p1",
        item_id: "p1",
        item_count: 1,
        quantity: 1,
        value: 2650,
        currency: "NPR",
        seller_id: "s1",
        category: "Clothing",
        brand: "Levi's",
        payment_method: "cod",
      },
    ]);
  });

  it("also tells the seller's report an order came in", async () => {
    await trackPurchase(order);
    expect((track as jest.Mock).mock.calls[1]).toEqual(["seller_order_received", { order_id: "o1", seller_id: "s1" }]);
  });

  it("counts an order once, even after the app restarts", async () => {
    await trackPurchase(order);
    expect(await trackPurchase(order)).toBe(false);
    resetPurchaseMemoryForTests(); // a fresh launch: only storage remembers
    expect(await trackPurchase(order)).toBe(false);
    expect(names().filter((n) => n === "order_placed")).toHaveLength(1);
  });

  it("counts two calls racing for one order once", async () => {
    const results = await Promise.all([trackPurchase(order), trackPurchase(order)]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("still tracks when storage fails", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("disk"));
    expect(await trackPurchase({ ...order, orderId: "o2" })).toBe(true);
  });

  it("credits a creator whose link was opened in the last 7 days", async () => {
    await captureReferralFromUrl(`thriftverse://product/p1?ref=${CREATOR}&utm_campaign=dashain`);
    await trackPurchase(order);
    expect((track as jest.Mock).mock.calls.find(([n]) => n === "referral_purchase")).toEqual([
      "referral_purchase",
      { creator_id: CREATOR, campaign: "dashain", order_id: "o1", value: 2650, currency: "NPR" },
    ]);
  });

  it("does not credit a creator for their own purchase", async () => {
    await captureReferralFromUrl(`thriftverse://product/p1?ref=${CREATOR}`);
    setAnalyticsContext({ userId: CREATOR });
    await trackPurchase(order);
    expect(names()).not.toContain("referral_purchase");
  });

  it("does not credit a referral older than the window", async () => {
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now - REFERRAL_WINDOW_MS - 1000);
    await captureReferralFromUrl(`thriftverse://product/p1?ref=${CREATOR}`);
    jest.spyOn(Date, "now").mockReturnValue(now);
    await trackPurchase(order);
    expect(names()).not.toContain("referral_purchase");
  });

  it("skips orders without an id", async () => {
    expect(await trackPurchase({ ...order, orderId: "" })).toBe(false);
    expect(track).not.toHaveBeenCalled();
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});
