import type { LineIconName } from "@/components/_atomic/atoms";

export interface MoneyTileProps {
  icon: LineIconName;
  label: string;
  value: string;
  /** "up" paints the number green; anything else leaves it ink. */
  valueTone?: "up" | "flat";
  /** Where the tile leads, e.g. "Withdraw". */
  action: string;
  onPress: () => void;
}

export interface StoreMoneyTilesProps {
  /** Ready to withdraw. */
  balance: number;
  /** This week against last, as a percent; null with nothing to compare. */
  weekDelta: number | null;
  onOpenEarnings: () => void;
  onOpenPerformance: () => void;
}
