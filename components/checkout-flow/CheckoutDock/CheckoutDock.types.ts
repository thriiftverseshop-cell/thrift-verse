export interface CheckoutDockProps {
  /** "Total incl. delivery". */
  totalLabel?: string;
  /** Formatted total; the row hides without it. */
  total?: string;
  /** Button text. */
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}
