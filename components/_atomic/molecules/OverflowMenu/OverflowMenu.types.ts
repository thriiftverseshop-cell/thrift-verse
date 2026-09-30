import type { LineIconName } from "@/components/_atomic/atoms";

export interface OverflowMenuItem {
  label: string;
  icon: LineIconName;
  onPress: () => void;
  /** "danger" for destructive items (Delete). They sit last, under a hairline. */
  tone?: "default" | "danger";
}

export interface OverflowMenuProps {
  items: OverflowMenuItem[];
  /** Trigger diameter in px. Default controlHeights.iconButton (48). */
  size?: number;
  /** Trigger look — "overlay" over photos. Default "canvas". */
  variant?: "canvas" | "overlay";
  /** Default "More options". */
  accessibilityLabel?: string;
}
