import { courierLabel, displayOrderCode, orderHeadline, orderMoney } from "../order-detail-view";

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

  it("hides the fee when the platform funded the discount", () => {
    const adminOffer = order({ payment: { ...order().payment, sellersEarning: 2850 } });
    expect(orderMoney(adminOffer, "seller").rows.some((r) => r.label === "Thriftverse fee")).toBe(false);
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
