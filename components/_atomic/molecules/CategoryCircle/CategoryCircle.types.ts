import type { LineIconName } from "@/components/_atomic/atoms";

export interface CategoryCircleProps {
  label: string;
  icon: LineIconName;
  onPress: () => void;
  /** Tan wash + caramel icon/label — the current selection. */
  highlighted?: boolean;
  accessibilityLabel?: string;
}
