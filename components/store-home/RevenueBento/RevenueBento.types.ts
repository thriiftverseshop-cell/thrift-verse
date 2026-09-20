import type { LineIconName } from "@/components/_atomic/atoms";

export interface TileProps {
  icon?: LineIconName;
  label: string;
  value: string;
  /** One line under the number saying why it is what it is. */
  note: string;
  /** "action" paints it caramel, "up" green; otherwise it stays faint. */
  noteTone?: "action" | "up";
  onPress: () => void;
  accessibilityLabel: string;
}

export interface RevenueBentoProps {
  /** Ready to withdraw. */
  confirmed: number;
  /** Earned but not yet delivered. */
  pending: number;
  /** Orders still waiting on the seller. */
  toShip: number;
  /** How long the oldest has waited ("26 h"); null when nothing is waiting. */
  oldestWait: string | null;
  weekTotal: number;
  /** This week against last, as a percent; null with nothing to compare. */
  weekDelta: number | null;
  onOpenEarnings: () => void;
  onOpenOrders: () => void;
  onOpenPerformance: () => void;
}
