export interface BuyDockBarProps {
  unitPrice: number;
  quantity: number;
  available: boolean;
  /** A running campaign covers delivery on this order. */
  freeDelivery: boolean;
  onBuy: () => void;
}
