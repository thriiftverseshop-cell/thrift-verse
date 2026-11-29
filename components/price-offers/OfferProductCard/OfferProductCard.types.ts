import type { StatusTone } from "@/components/_atomic/atoms";

export interface OfferProductCardProps {
  /** Photo URL. */
  image?: string;
  title: string;
  /** The item's price now. */
  listPrice: number;
  /** turnLabel + statusTone — "Your turn", "Accepted — buy now". */
  badge: { label: string; tone: StatusTone };
  /** "23h 5m" left on the turn, or on the accepted price. */
  timeLeft?: string | null;
  /** Opens the item. */
  onPress: () => void;
}
