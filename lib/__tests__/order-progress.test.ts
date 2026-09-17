import { expectedDeliveryDate, isOngoing, orderStage, shipByDate, shipByLabel, stepIndex } from "../order-progress";

// My Orders reads an order's progress from `status` + NCM's last delivery
// status (there are no packed/shipped columns). These pin that mapping so a
// new courier status or order status can't silently land on the wrong step.

const order = (status: string, ncm_delivery_status: string | null = null) => ({ status, ncm_delivery_status });

describe("orderStage", () => {
  it("treats a pending order as placed", () => {
    expect(orderStage(order("pending"))).toBe("placed");
  });

  it("is handed over while the courier hasn't picked it up", () => {
    expect(orderStage(order("processing", "Pickup Order Created"))).toBe("handed_over");
    expect(orderStage(order("processing", "Sent for Pickup"))).toBe("handed_over");
    expect(orderStage(order("processing", null))).toBe("handed_over");
  });

  it("is in transit once picked up", () => {
    expect(orderStage(order("processing", "Pickup Complete"))).toBe("in_transit");
    expect(orderStage(order("processing", "Sent for Delivery"))).toBe("in_transit");
  });

  it("is delivered when completed or when NCM says delivered before the sync", () => {
    expect(orderStage(order("completed", "Delivered"))).toBe("delivered");
    expect(orderStage(order("processing", "Delivered"))).toBe("delivered");
  });

  it("keeps refund and cancel states", () => {
    expect(orderStage(order("refund_requested"))).toBe("refund_requested");
    expect(orderStage(order("refunded"))).toBe("refunded");
    expect(orderStage(order("cancelled"))).toBe("cancelled");
  });
});

describe("isOngoing / stepIndex", () => {
  it("keeps active and refund-requested orders on cards", () => {
    expect(isOngoing(order("pending"))).toBe(true);
    expect(isOngoing(order("refund_requested"))).toBe(true);
    expect(isOngoing(order("completed"))).toBe(false);
    expect(isOngoing(order("cancelled"))).toBe(false);
  });

  it("walks the 4-step strip", () => {
    expect(stepIndex("placed")).toBe(1);
    expect(stepIndex("handed_over")).toBe(2);
    expect(stepIndex("in_transit")).toBe(3);
    expect(stepIndex("delivered")).toBe(4);
  });
});

describe("shipByDate / shipByLabel", () => {
  it("adds 3 business days, skipping Saturday", () => {
    // Thu 2026-09-10 → Fri, (Sat skipped), Sun, Mon
    const due = shipByDate("2026-09-10T10:00:00");
    expect(due.getDay()).toBe(1);
    expect(due.getDate()).toBe(14);
  });

  it("names the weekday, today, or overdue", () => {
    expect(shipByLabel("2026-09-10T10:00:00", new Date("2026-09-11T09:00:00"))).toEqual({ label: "Ship by Mon", overdue: false });
    expect(shipByLabel("2026-09-10T10:00:00", new Date("2026-09-14T18:00:00"))).toEqual({ label: "Ship today", overdue: false });
    expect(shipByLabel("2026-09-10T10:00:00", new Date("2026-09-15T08:00:00"))).toEqual({ label: "Overdue", overdue: true });
  });
});

describe("expectedDeliveryDate", () => {
  it("adds NCM's delivery days after the ship-by date", () => {
    // Ship by Mon 14 → expected Thu 17
    const expected = expectedDeliveryDate("2026-09-10T10:00:00");
    expect(expected.getDate()).toBe(17);
    expect(expected.getDay()).toBe(4);
  });
});
