import type { EarningsPeriod } from "@/lib/earnings-period";

export interface PeriodSheetProps {
  visible: boolean;
  onClose: () => void;
  value: EarningsPeriod;
  onSelect: (period: EarningsPeriod) => void;
}
