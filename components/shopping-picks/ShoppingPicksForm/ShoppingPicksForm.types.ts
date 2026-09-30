import type { ShoppingPicks } from "@/lib/shopping-preferences";

export interface ShoppingPicksFormProps {
  picks: ShoppingPicks;
  onChange: (picks: ShoppingPicks) => void;
}
