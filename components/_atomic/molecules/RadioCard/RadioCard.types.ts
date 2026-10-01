import type { ReactNode } from "react";

export interface RadioCardProps {
  title: string;
  subtitle?: string;
  /** Right side: a price, a FREE tag, "Not enough". */
  trailing?: ReactNode;
  selected: boolean;
  /** Stays visible, dimmed and untappable. */
  disabled?: boolean;
  onPress: () => void;
  /** Extra content under the row (a note that only applies to this choice). */
  children?: ReactNode;
}
