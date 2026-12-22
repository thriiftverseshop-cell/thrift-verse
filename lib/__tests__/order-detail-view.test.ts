import { courierLabel, displayOrderCode, orderHeadline, orderMoney, PLATFORM_DISCOUNT_NOTE, platformFunded } from "../order-detail-view";

// The buyer and seller order screens read the same order. These pin what each
// side is told at every stage, and that the seller's money never includes the
// delivery fee (that goes to the courier) while the buyer's always does.

const order = (over: Record<string, any> = {}): any => ({
  type: "order",
  status: "pending",
  ncm: null,
  createdAt: "2026-09-10T10:00:00",
  completedAt: null,
  updatedAt: "2026-09-10T10:00:00",
  cancellation: null,
  buyer: { name: "Maya Lama", email: "m@x.com", phone: "9800000000" },
  payment: {
    method: "eSewa",
    transactionCode: "T1",
    subtotal: 3000,
    discountedSubtotal: 2400,
    offerCode: "RIMA20",
    offerDiscountPercent: 20,
    offerDiscountAmount: 600,
    total: 2570,
    sellersEarning: 2280,
  },
  shipping: { method: "home", fee: 170, deliveryDiscount: 0, address: null },
  paidWithThriftcoin: false,
  thriftcoinSpent: 0,
  ...over,
});

describe("orderHeadline", () => {
  it("tells the seller the ship-by day and the buyer that it's being prepared", () => {
    const now = new Date("2026-09-11T09:00:00");
    expect(orderHeadline(order(), "seller", now).badge).toEqual({ label: "Ship by Mon", tone: "warning" });
    expect(orderHeadline(order(), "buyer", now).title).toBe("The seller is getting it ready");
    expect(orderHeadline(order(), "buyer", now).step).toBe(1);
  });

  it("flags an overdue shipment for the seller", () => {
    const late = orderHeadline(order(), "seller", new Date("2026-09-16T09:00:00"));
    expect(late.badge.tone).toBe("error");
    expect(late.title).toBe("Shipping is overdue");
  });

  it("follows the courier into transit and delivery", () => {
    const transit = order({ status: "processing", ncm: { deliveryStatus: "Sent for Delivery" } });
    expect(orderHeadline(transit, "buyer").note).toBe("Your parcel is out for delivery.");
    expect(orderHeadline(transit, "seller").title).toBe("On its way to Maya");

    const done = order({ status: "completed", completedAt: "2026-09-15T12:00:00" });
    expect(orderHeadline(done, "seller").title).toBe("Delivered — you earned Rs 2,280");
    expect(orderHeadline(done, "buyer").step).toBe(4);
  });

  it("drops the strip for cancelled orders and says who cancelled", () => {
    const cancelled = order({ status: "cancelled", cancellation: { cancelledBy: "buyer", cancelledAt: "2026-09-11T08:00:00" } });
    expect(orderHeadline(cancelled, "seller")).toMatchObject({ title: "Cancelled by the buyer", step: null });
    expect(orderHeadline(cancelled, "buyer").title).toBe("You cancelled this order");
  });
});

describe("orderMoney", () => {
  it("ends the buyer on what they paid, with delivery", () => {
    const money = orderMoney(order(), "buyer");
    expect(money.totalLabel).toBe("Paid");
    expect(money.total).toBe("Rs 2,570");
    expect(money.rows.map((r) => r.label)).toEqual(["Subtotal", "Discount · RIMA20", "Delivery"]);
  });

  it("says 'to pay on delivery' for cash orders", () => {
    expect(orderMoney(order({ payment: { ...order().payment, method: "COD" } }), "buyer").totalLabel).toBe("To pay on delivery");
  });

  it("ends the seller on earnings and shows the platform fee", () => {
    const money = orderMoney(order(), "seller");
    expect(money.totalLabel).toBe("You earn");
    expect(money.total).toBe("Rs 2,280");
    expect(money.rows.find((r) => r.label === "Thriftverse fee")?.value).toBe("− Rs 120");
    // Delivery is the courier's money, not a deduction from earnings.
    expect(money.rows.some((r) => r.label.startsWith("Delivery"))).toBe(false);
  });

  it("shows the fee rate saved on the order (085), not today's rate", () => {
    // A closet sale at 10%: 2400 discounted − 240 fee = 2160.
    const closet = order({ payment: { ...order().payment, sellersEarning: 2160, platformFeePercent: 10 } });
    const money = orderMoney(closet, "seller");
    expect(money.rows.find((r) => r.label.startsWith("Thriftverse fee"))).toEqual({ label: "Thriftverse fee · 10%", value: "− Rs 240" });
    const half = order({ payment: { ...order().payment, sellersEarning: 2220, platformFeePercent: 7.5 } });
    expect(orderMoney(half, "seller").rows.some((r) => r.label === "Thriftverse fee · 7.5%")).toBe(true);
    // An order from before 085 has no saved rate: no percentage on the label.
    expect(orderMoney(order({ payment: { ...order().payment, platformFeePercent: null } }), "seller").rows.some((r) => r.label === "Thriftverse fee")).toBe(true);
  });

  it("hides a negative fee on an old order without its source", () => {
    const adminOffer = order({ payment: { ...order().payment, sellersEarning: 2850 } });
    expect(orderMoney(adminOffer, "seller").rows.some((r) => r.label === "Thriftverse fee")).toBe(false);
  });
});

// A discount Thriftverse pays for — a Thriftverse offer (072) or an admin
// promo code — never comes off the seller's items: they're paid on the full
// price, minus the 5% fee on it. The rows must add up to sellers_earning.
describe("orderMoney · discounts paid by Thriftverse", () => {
  const rupees = (value: string) => Number(value.replace(/[^0-9.]/g, ""));
  // Subtotal − fee = earnings; the discount row is shown, not subtracted.
  const addsUp = (money: ReturnType<typeof orderMoney>) => {
    const subtotal = rupees(money.rows[0].value);
    const fee = rupees(money.rows.find((r) => r.label === "Thriftverse fee")?.value ?? "0");
    return subtotal - fee === rupees(money.total);
  };

  const thriftverseOffer = order({
    payment: {
      ...order().payment,
      offerCode: null,
      offerDiscountPercent: null,
      offerDiscountAmount: 0,
      platformOfferDiscount: 450,
      discountedSubtotal: 2550,
      total: 2720,
      sellersEarning: 2850,
    },
  });
  const promoCode = order({
    payment: { ...order().payment, offerCode: "DASHAIN", offerSource: "admin", sellersEarning: 2850 },
  });

  it("knows which discounts Thriftverse paid", () => {
    expect(platformFunded(thriftverseOffer.payment)).toBe(true);
    expect(platformFunded(promoCode.payment)).toBe(true);
    expect(platformFunded(order().payment)).toBe(false);
  });

  it("pays the seller on full price for a Thriftverse offer", () => {
    const money = orderMoney(thriftverseOffer, "seller");
    expect(money.rows).toEqual([
      { label: "Subtotal", value: "Rs 3,000" },
      { label: "Thriftverse discount", value: "Rs 450" },
      { label: "Thriftverse fee", value: "− Rs 150" },
    ]);
    expect(money.total).toBe("Rs 2,850");
    expect(money.note).toBe(PLATFORM_DISCOUNT_NOTE);
    expect(addsUp(money)).toBe(true);
  });

  it("pays the seller on full price for an admin promo code", () => {
    const money = orderMoney(promoCode, "seller");
    expect(money.rows.find((r) => r.label === "Thriftverse discount")?.value).toBe("Rs 600");
    expect(money.rows.find((r) => r.label === "Thriftverse fee")?.value).toBe("− Rs 150");
    expect(money.rows.some((r) => r.label.startsWith("Discount"))).toBe(false);
    expect(addsUp(money)).toBe(true);
  });

  it("keeps the seller's own code coming off their items", () => {
    const money = orderMoney(order(), "seller");
    expect(money.rows.map((r) => r.label)).toEqual(["Subtotal", "Discount · RIMA20", "Thriftverse fee"]);
    expect("note" in money).toBe(false);
  });

  it("shows the buyer the Thriftverse offer they got", () => {
    const money = orderMoney(thriftverseOffer, "buyer");
    expect(money.rows.map((r) => r.label)).toEqual(["Subtotal", "Thriftverse offer", "Delivery"]);
    expect(money.rows[1].value).toBe("− Rs 450");
    expect(money.total).toBe("Rs 2,720");
  });
});

describe("courierLabel / displayOrderCode", () => {
  it("translates NCM's wording for buyers only", () => {
    expect(courierLabel("Arrived", "buyer")).toBe("Arrived at your local branch");
    expect(courierLabel("Arrived", "seller")).toBe("Arrived");
  });

  it("adds the hash once", () => {
    expect(displayOrderCode("TV1024")).toBe("#TV1024");
    expect(displayOrderCode("#ORD-1024")).toBe("#ORD-1024");
  });
});
