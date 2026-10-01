export interface BalanceCardProps {
  /** Shown in caps ("Available to withdraw"). */
  label: string;
  /** Already formatted ("Rs 32,400"). */
  amount: string;
  /** Where the money goes ("Paid to eSewa · @rima"), or what's missing. */
  note: string;
  /** Makes the note a caramel link ("Link eSewa to withdraw"). */
  onPressNote?: () => void;
  /** Text on the ink button ("Withdraw"). */
  actionLabel: string;
  onAction: () => void;
  disabled?: boolean;
  /** Why the button is off ("Minimum withdrawal Rs 100"). */
  caption?: string;
}
