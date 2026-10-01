import { dayLabel, deltaPercent, periodRange, seriesToChart } from "../earnings-period";
import type { EarningsSeriesPoint } from "../seller-earnings";

// lib/seller-earnings pulls in the Supabase client; only its types are used here.
jest.mock("../supabase", () => ({ supabase: {} }));

/** Noon, so a timezone offset can't push the date across midnight. */
const NOW = new Date(2026, 8, 17, 12, 0, 0); // Thu 17 Sep 2026

const days = (count: number, net = 100): EarningsSeriesPoint[] =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(2026, 8, 17 - (count - 1 - index));
    const pad = (value: number) => String(value).padStart(2, "0");
    return { day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`, net, orders: 1 };
  });

describe("periodRange", () => {
  it("ends every running period at the start of tomorrow", () => {
    for (const period of ["today", "7d", "30d", "90d", "this_month"] as const) {
      expect(periodRange(period, NOW).to).toEqual(new Date(2026, 8, 18));
    }
  });

  it("counts today as one of the last N days", () => {
    expect(periodRange("today", NOW).from).toEqual(new Date(2026, 8, 17));
    expect(periodRange("7d", NOW).from).toEqual(new Date(2026, 8, 11));
    expect(periodRange("30d", NOW).from).toEqual(new Date(2026, 7, 19));
  });

  it("labels months by name and covers last month exactly", () => {
    expect(periodRange("this_month", NOW)).toMatchObject({ from: new Date(2026, 8, 1), label: "September" });
    expect(periodRange("last_month", NOW)).toMatchObject({
      from: new Date(2026, 7, 1),
      to: new Date(2026, 8, 1),
      label: "August",
    });
  });
});

describe("deltaPercent", () => {
  it("rounds growth and decline to whole percent", () => {
    expect(deltaPercent(1184, 1000)).toBe(18);
    expect(deltaPercent(500, 1000)).toBe(-50);
    expect(deltaPercent(1000, 1000)).toBe(0);
  });

  it("has nothing to compare with when the period before earned nothing", () => {
    expect(deltaPercent(500, 0)).toBeNull();
    expect(deltaPercent(0, 0)).toBeNull();
  });
});

describe("seriesToChart", () => {
  it("draws no trend for a single day", () => {
    expect(seriesToChart(days(1), NOW).kind).toBe("none");
    expect(seriesToChart([], NOW).kind).toBe("none");
  });

  it("draws a week as bars with weekday letters and today highlighted", () => {
    const chart = seriesToChart(days(7), NOW);
    expect(chart.kind).toBe("bars");
    expect(chart.labels).toEqual(["F", "S", "S", "M", "T", "W", "T"]);
    expect(chart.highlightIndex).toBe(6);
    expect(chart.values).toHaveLength(7);
  });

  it("draws longer periods as a line with a few dated labels, the last day always labelled", () => {
    const chart = seriesToChart(days(30), NOW);
    expect(chart.kind).toBe("line");
    expect(chart.labels).toHaveLength(30);
    expect(chart.labels[29]).toBe("Sep 17");
    const shown = chart.labels.filter(Boolean);
    expect(shown.length).toBeGreaterThanOrEqual(3);
    expect(shown.length).toBeLessThanOrEqual(6);
  });

  it("highlights the last day when today is outside the period", () => {
    const august = days(10).map((point, index) => ({ ...point, day: `2026-08-${String(index + 1).padStart(2, "0")}` }));
    expect(seriesToChart(august, NOW).highlightIndex).toBe(9);
  });

  it("reads numeric strings from the database as numbers", () => {
    const chart = seriesToChart([{ day: "2026-09-16", net: "250.50" as unknown as number, orders: 1 }, ...days(1)], NOW);
    expect(chart.values[0]).toBe(250.5);
  });
});

describe("dayLabel", () => {
  it("formats a series day without shifting it across timezones", () => {
    expect(dayLabel("2026-09-08")).toBe("Tue, Sep 8");
  });
});
