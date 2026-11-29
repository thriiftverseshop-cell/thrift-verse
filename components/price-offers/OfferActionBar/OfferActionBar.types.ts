import type { PriceOfferAction } from "@/lib/price-offer-rules";

export interface OfferActionBarProps {
  /** From allowedActions, in display order — the main action last. */
  actions: PriceOfferAction[];
  /** The action in flight: its button spins and the others wait. */
  busy: PriceOfferAction | null;
  onAction: (action: PriceOfferAction) => void;
  /** Text on the "buy" button: "Buy at Rs 900 · 47h left". */
  buyLabel?: string;
  /** Quiet line over the buttons ("Reply within 23h"). */
  hint?: string | null;
  /** The last action's failure, shown over the buttons. */
  error?: string | null;
}
