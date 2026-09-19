import type { EarningsSeriesPoint } from "@/lib/seller-earnings";
import dayjs from "dayjs";

/**
 * The time ranges Earnings and Performance report on, and how a period's daily
 * series becomes a chart. Ranges end at the start of tomorrow, so a period
 * never shows empty days that haven't happened yet. No React here.
 */

export type EarningsPeriod = "today" | "7d" | "30d" | "this_month" | "last_month" | "90d";

export interface PeriodRange {
  from: Date;
  /** Exclusive. */
  to: Date;
  /** "Last 7 days", "September". */
  label: string;
  /** What the period is compared with: "vs the 7 days before". */
  previousLabel: string;
}

/** The chips on the Performance screen; the longer ranges sit behind "More". */
export const QUICK_PERIODS: { value: EarningsPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
];

export const MORE_PERIODS: { value: EarningsPeriod; label: string }[] = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "90d", label: "Last 90 days" },
];

export function periodRange(period: EarningsPeriod, now: Date = new Date()): PeriodRange {
  const today = dayjs(now).startOf("day");
  const tomorrow = today.add(1, "day");
  const lastDays = (days: number): PeriodRange => ({
    from: today.subtract(days - 1, "day").toDate(),
    to: tomorrow.toDate(),
    label: `Last ${days} days`,
    previousLabel: `vs the ${days} days before`,
  });

  switch (period) {
    case "today":
      return { from: today.toDate(), to: tomorrow.toDate(), label: "Today", previousLabel: "vs yesterday" };
    case "7d":
      return lastDays(7);
    case "30d":
      return lastDays(30);
    case "90d":
      return lastDays(90);
    case "this_month":
      return {
        from: today.startOf("month").toDate(),
        to: tomorrow.toDate(),
        label: today.format("MMMM"),
        previousLabel: "vs the days before",
      };
    case "last_month": {
      const start = today.startOf("month").subtract(1, "month");
      return {
        from: start.toDate(),
        to: today.startOf("month").toDate(),
        label: start.format("MMMM"),
        previousLabel: "vs the month before",
      };
    }
  }
}

/** Growth against the previous period, in whole percent; null when there's nothing to compare with. */
export function deltaPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** "Mon, Sep 8" for a series day ("2026-09-08"). */
export function dayLabel(day: string): string {
  return dayjs(day).format("ddd, MMM D");
}

export interface TrendChartData {
  values: number[];
  /** One per value; "" where the axis stays quiet. */
  labels: string[];
  /** Bar or point to emphasise — today, or the last day of a finished period. */
  highlightIndex: number;
  /** A week reads best as bars, anything longer as a line; a single day has no trend. */
  kind: "bars" | "line" | "none";
}

const AXIS_LABELS = 4;

export function seriesToChart(series: EarningsSeriesPoint[], now: Date = new Date()): TrendChartData {
  const values = series.map((point) => Number(point.net) || 0);
  const todayKey = dayjs(now).format("YYYY-MM-DD");
  const todayIndex = series.findIndex((point) => point.day === todayKey);
  const highlightIndex = todayIndex >= 0 ? todayIndex : Math.max(0, series.length - 1);

  if (series.length <= 1) return { values, labels: [], highlightIndex, kind: "none" };

  if (series.length <= 7) {
    return { values, labels: series.map((point) => dayjs(point.day).format("dd").charAt(0)), highlightIndex, kind: "bars" };
  }

  const step = Math.max(1, Math.round((series.length - 1) / AXIS_LABELS));
  const labels = series.map((point, index) =>
    index % step === 0 && series.length - 1 - index >= step / 2 ? dayjs(point.day).format("MMM D") : "",
  );
  labels[series.length - 1] = dayjs(series[series.length - 1].day).format("MMM D");
  return { values, labels, highlightIndex, kind: "line" };
}
