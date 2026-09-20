import type { EarningsSeriesPoint } from "@/lib/seller-earnings";

export interface DaysGroupProps {
  /** The period's daily series; days without sales are left out. */
  series: EarningsSeriesPoint[];
}
