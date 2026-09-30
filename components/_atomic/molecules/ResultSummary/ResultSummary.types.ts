import type { LineIconName } from "@/components/_atomic/atoms";

export interface ResultSummaryProps {
  /** "128 finds for "vintage nike"". */
  text: string;
  /** Caramel action on the right ("Save search"). */
  actionLabel?: string;
  actionIcon?: LineIconName;
  onAction?: () => void;
}
