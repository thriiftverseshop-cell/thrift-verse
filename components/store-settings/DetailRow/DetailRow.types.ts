import type { LineIconName } from "@/components/_atomic/atoms";
import type { ReactNode } from "react";

export interface DetailRowProps {
  icon: LineIconName;
  label: string;
  /** Second line under the label ("20% off is live"). */
  note?: string;
  /** Right side: faint text, or a node — a status badge, a code chip. */
  value?: string | ReactNode;
  /** What a screen reader says for a node `value`; a text value is read as is. */
  valueLabel?: string;
  onPress: () => void;
  /** Default true. */
  showChevron?: boolean;
}
