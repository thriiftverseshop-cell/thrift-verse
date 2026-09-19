import type { TrendChartData } from "@/lib/earnings-period";

export interface RevenueHeroProps {
  /** "Last 7 days", "September". */
  periodLabel: string;
  /** Net for the period, in rupees. */
  net: number;
  orderCount: number;
  /** Whole percent against the period before; null when there's nothing to compare with. */
  delta: number | null;
  /** "vs the 7 days before". */
  previousLabel: string;
  chart: TrendChartData;
}
