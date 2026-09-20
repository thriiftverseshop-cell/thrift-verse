import type { LineIconName } from "@/components/_atomic/atoms";

export interface SelectableChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** "md" 44 (sheet options) · "sm" 36 (chip rows). Default "md". */
  size?: "md" | "sm";
  /** "radio" for one-of choices, "checkbox" for multi-select. Default "radio". */
  role?: "radio" | "checkbox";
  /** Icon before the label (e.g. sliders on "Filters"). */
  icon?: LineIconName;
  /** Icon after the label (e.g. a chevron on a dropdown chip). */
  trailingIcon?: LineIconName;
  /** How many items the option holds, after the label ("Pending 3"). */
  count?: number;
  accessibilityLabel?: string;
}
