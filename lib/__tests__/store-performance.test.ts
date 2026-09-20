import { buildInsight, isEarningsPeriod, nepalDay, salesDelta, summarizeStoreSales, type StoreSalesOrder } from "../store-performance";

// lib/store-orders and lib/seller-earnings pull in the Supabase client; only their types are used here.
jest.mock("../supabase", () => ({ supabase: {} }));

/** Midnight in Nepal (UTC+05:45) on the given September day, as an instant. */
const nepalMidnight = (day: number) => new Date(Date.UTC(2026, 8, day) - (5 * 60 + 45) * 60 * 1000);
/** Noon in Nepal on the given September day, as an ISO string. */
const noon = (day: number) => new Date(nepalMidnight(day).getTime() + 12 * 60 * 60 * 1000).toISOString();

// Sat 12 Sep → Fri 18 Sep 2026, Nepal days; the week before is 5–11 Sep.
const RANGE = { from: nepalMidnight(12), to: nepalMidnight(19) };

let seq = 0;
const order = (overrides: Partial<StoreSalesOrder>): StoreSalesOrder => ({
  id: `o${++seq}`,
  status: "completed",
  created_at: noon(15),
  sellers_earning: 950,
  platform_earnings: 50,
  quantity: 1,
  product: { id: "p1", title: "Denim jacket", cover_image: "p1.jpg" },
  order_items: null,
  ...overrides,
});

describe("nepalDay", () => {
  it("rolls over at Nepal midnight, not UTC midnight", () => {
    expect(nepalDay("2026-09-14T18:14:00Z")).toBe("2026-09-14");
    expect(nepalDay("2026-09-14T18:15:00Z")).toBe("2026-09-15");
  });
});

describe("isEarningsPeriod", () => {
  it("accepts the Performance periods only", () => {
    expect(isEarningsPeriod("7d")).toBe(true);
    expect(isEarningsPeriod("last_month")).toBe(true);
    expect(isEarningsPeriod("custom")).toBe(false);
    expect(isEarningsPeriod(undefined)).toBe(false);
  });
});

describe("summarizeStoreSales", () => {
  it("counts completed orders in the range only", () => {
    const summary = summarizeStoreSales(
      [
        order({}),
        order({ status: "processing" }),
        order({ status: "refunded" }),
        order({ status: "cancelled" }),
        order({ created_at: noon(19) }),
      ],
      RANGE,
    );
    expect(summary.totals.order_count).toBe(1);
    expect(summary.totals.net).toBe(950);
    expect(summary.totals.fees).toBe(50);
    expect(summary.totals.gross).toBe(1000);
    expect(summary.totals.earned_net).toBe(950);
    expect(summary.totals.ongoing_net).toBe(0);
    expect(summary.totals.refunds).toBe(0);
  });

  it("works out the average order and pieces sold", () => {
    const summary = summarizeStoreSales(
      [
        order({ sellers_earning: 1000, quantity: 3 }),
        order({
          sellers_earning: 600,
          product: null,
          order_items: [
            { id: "i1", product_name: "Scarf", quantity: 2, cover_image: "s.jpg" },
            { id: "i2", product_name: "Belt", quantity: 1, cover_image: null },
          ],
        }),
      ],
      RANGE,
    );
    expect(summary.totals.items_sold).toBe(6);
    expect(summary.totals.aov).toBe(800);
  });

  it("compares with the same length of time just before", () => {
    const summary = summarizeStoreSales(
      [order({ sellers_earning: 1200 }), order({ created_at: noon(5), sellers_earning: 1000 }), order({ created_at: noon(4) })],
      RANGE,
    );
    expect(summary.previous).toEqual({ net: 1000, order_count: 1 });
    expect(salesDelta(summary)).toBe(20);
  });

  it("has one point per Nepal day, zeros included", () => {
    const summary = summarizeStoreSales([order({ created_at: "2026-09-14T18:30:00Z" }), order({ created_at: noon(15) })], RANGE);
    expect(summary.series.map((point) => point.day)).toEqual([
      "2026-09-12",
      "2026-09-13",
      "2026-09-14",
      "2026-09-15",
      "2026-09-16",
      "2026-09-17",
      "2026-09-18",
    ]);
    expect(summary.series[3]).toEqual({ day: "2026-09-15", net: 1900, orders: 2 });
    expect(summary.series[2]).toEqual({ day: "2026-09-14", net: 0, orders: 0 });
  });

  it("ranks products by what they netted, sharing a multi-item order by quantity", () => {
    const summary = summarizeStoreSales(
      [
        order({ sellers_earning: 500, quantity: 1 }),
        order({ sellers_earning: 400, quantity: 1 }),
        order({
          sellers_earning: 1500,
          product: null,
          order_items: [
            { id: "i1", product_name: "Scarf", quantity: 2, cover_image: "s.jpg" },
            { id: "i2", product_name: "Belt", quantity: 1, cover_image: null },
          ],
        }),
      ],
      RANGE,
    );
    expect(summary.top_products.map((product) => [product.title, product.qty, product.net, product.product_id])).toEqual([
      ["Scarf", 2, 1000, null],
      ["Denim jacket", 2, 900, "p1"],
      ["Belt", 1, 500, null],
    ]);
  });

  it("returns zeros for a period with no sales", () => {
    const summary = summarizeStoreSales([], RANGE);
    expect(summary.totals).toMatchObject({ net: 0, order_count: 0, items_sold: 0, aov: 0 });
    expect(summary.series).toHaveLength(7);
    expect(summary.top_products).toEqual([]);
    expect(salesDelta(summary)).toBeNull();
  });
});

describe("buildInsight", () => {
  // 2026-09-12 is a Saturday.
  const series = [
    { day: "2026-09-12", net: 3000, orders: 2 },
    { day: "2026-09-13", net: 500, orders: 1 },
    { day: "2026-09-14", net: 0, orders: 0 },
  ];

  it("nudges toward listing when nothing sold", () => {
    expect(buildInsight([{ day: "2026-09-12", net: 0, orders: 0 }], null)).toMatchObject({ tone: "neutral" });
  });

  it("celebrates strong growth and names the best day", () => {
    const insight = buildInsight(series, 35);
    expect(insight.tone).toBe("success");
    expect(insight.message).toContain("up 35%");
    expect(insight.message).toContain("Saturday");
  });

  it("flags a dip", () => {
    const insight = buildInsight(series, -25);
    expect(insight.tone).toBe("warning");
    expect(insight.message).toContain("down 25%");
  });

  it("points at the best day when growth is steady or unknown", () => {
    expect(buildInsight(series, 5)).toMatchObject({ tone: "info" });
    expect(buildInsight(series, null).message).toMatch(/^Saturday is your top-earning day/);
  });
});
