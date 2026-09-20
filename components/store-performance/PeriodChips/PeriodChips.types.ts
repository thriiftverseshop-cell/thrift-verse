import type { EarningsPeriod } from "@/lib/earnings-period";

export interface PeriodChipsProps {
  value: EarningsPeriod;
  onChange: (period: EarningsPeriod) => void;
}
