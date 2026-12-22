import type { LineIconName } from "@/components/_atomic/atoms";

export interface CircleIconButtonProps {
  icon: LineIconName;
  onPress: () => void;
  /** Required: an icon-only control has no visible text to announce. */
  accessibilityLabel: string;
  /** Shows the small amber attention dot (unread, order on its way). */
  showDot?: boolean;
  /** Shows a red number badge instead of the dot when above 0 (capped at "99+"). */
  count?: number;
  /** Diameter in px. Default controlHeights.iconButton (48). */
  size?: number;
  /**
   * "canvas" (default) on white screens; "overlay" — white with a soft shadow —
   * over photos; "outline" — white with a hairline ring, to sit beside
   * OutlinePillButtons.
   */
  variant?: "canvas" | "overlay" | "outline";
}
