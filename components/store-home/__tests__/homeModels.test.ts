import { oldestWait, shipTasks, toShipCount, waitingFor } from "@/components/store-home/homeModels";
import type { StoreOrder } from "@/lib/store-orders";

const NOW = new Date("2026-09-20T12:00:00Z").getTime();
const hoursAgo = (hours: number) => new Date(NOW - hours * 3600_000).toISOString();

const order = (over: Partial<StoreOrder> = {}): StoreOrder =>
  ({
    id: "11111111-2222-3333-4444-555555555555",
    order_code: "TV1024",
    status: "pending",
    buyer_name: "Sita Gurung",
    created_at: hoursAgo(1),
    sellers_earning: 1000,
    ...over,
  }) as StoreOrder;

describe("waitingFor — how long an order has sat", () => {
  it("counts minutes, then hours, then days", () => {
    expect(waitingFor(new Date(NOW - 30_000).toISOString(), NOW)).toBe("just now");
    expect(waitingFor(hoursAgo(0.5), NOW)).toBe("30 min");
    expect(waitingFor(hoursAgo(26), NOW)).toBe("26 h");
    expect(waitingFor(hoursAgo(72), NOW)).toBe("3 d");
  });

  it("never reads as negative when a clock is ahead", () => {
    expect(waitingFor(new Date(NOW + 60_000).toISOString(), NOW)).toBe("just now");
  });
});

describe("shipTasks — what Home puts under Today", () => {
  it("lists only the orders waiting on the seller", () => {
    const tasks = shipTasks(
      [
        order({ id: "a", status: "pending" }),
        order({ id: "b", status: "completed" }),
        order({ id: "c", status: "processing" }),
        order({ id: "d", status: "refunded" }),
      ],
      5,
      NOW,
    );
    expect(tasks.map((task) => task.orderId)).toEqual(["a", "c"]);
  });

  it("puts the oldest first — that's the buyer about to ask", () => {
    const tasks = shipTasks(
      [
        order({ id: "new", created_at: hoursAgo(1) }),
        order({ id: "old", created_at: hoursAgo(26) }),
      ],
      5,
      NOW,
    );
    expect(tasks[0].orderId).toBe("old");
    expect(tasks[0].waiting).toBe("26 h");
  });

  it("caps the strip — Home is a nudge, not the Orders screen", () => {
    const many = Array.from({ length: 6 }, (_, i) => order({ id: `o${i}` }));
    expect(shipTasks(many, 2, NOW)).toHaveLength(2);
  });

  it("says pack for a new order and pickup for one already booked", () => {
    expect(shipTasks([order({ status: "pending" })], 1, NOW)[0].action).toBe("pack");
    expect(shipTasks([order({ status: "processing" })], 1, NOW)[0].action).toBe("pickup");
  });

  it("falls back rather than showing a blank buyer", () => {
    expect(shipTasks([order({ buyer_name: "  " })], 1, NOW)[0].buyer).toBe("A buyer");
  });

  it("is empty when nothing is waiting", () => {
    expect(shipTasks([order({ status: "completed" })], 2, NOW)).toEqual([]);
  });
});

describe("toShipCount and oldestWait — the tile beside Today", () => {
  it("counts every waiting order, not just the ones Today names", () => {
    const many = Array.from({ length: 5 }, (_, i) => order({ id: `o${i}` }));
    expect(toShipCount(many)).toBe(5);
    expect(shipTasks(many, 2, NOW)).toHaveLength(2);
  });

  it("reports the longest wait", () => {
    expect(oldestWait([order({ created_at: hoursAgo(2) }), order({ created_at: hoursAgo(30) })], NOW)).toBe("30 h");
  });

  it("has no wait to report when nothing is waiting", () => {
    expect(oldestWait([order({ status: "completed" })], NOW)).toBeNull();
    expect(toShipCount([])).toBe(0);
  });
});
