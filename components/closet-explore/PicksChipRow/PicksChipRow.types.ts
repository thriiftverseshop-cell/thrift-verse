import type { ShoppingPicks } from "@/lib/shopping-preferences";

export interface PicksChipRowProps {
  picks: ShoppingPicks;
  /** null once the last chip is removed. */
  onChange: (picks: ShoppingPicks | null) => void;
}
