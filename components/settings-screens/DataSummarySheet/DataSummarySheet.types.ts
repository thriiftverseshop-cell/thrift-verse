import type { DataSummary } from "@/hooks/useDataPrivacy";

export interface DataSummarySheetProps {
  visible: boolean;
  /** null while it loads. */
  summary: DataSummary | null;
  onClose: () => void;
}
