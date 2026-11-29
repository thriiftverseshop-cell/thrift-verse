export interface BuyDockOffer {
  /** Open to offers and nothing running yet: "Make an offer" beside Buy now. */
  onMakeOffer?: () => void;
  /** A negotiation waiting on someone: a line over the bar that opens it. */
  pending?: {
    /** "Offer sent · Rs 900 · waiting for seller", "Seller countered Rs 950". */
    label: string;
    /** The buyer has to answer — the line asks for attention. */
    yourTurn: boolean;
    onPress: () => void;
  };
  /** An accepted offer: the bar charges this, for one piece. */
  accepted?: {
    amount: number;
    listPrice: number;
    /** "47h" — time left to buy at this price. */
    timeLeft: string | null;
  };
}

export interface BuyDockBarProps {
  unitPrice: number;
  quantity: number;
  available: boolean;
  /** A running campaign covers delivery on this order. */
  freeDelivery: boolean;
  onBuy: () => void;
  /** Make an offer, when the listing takes offers (and the flag is on). */
  offer?: BuyDockOffer;
}
