export interface ActionDockProps {
  /** Button text. */
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Left of an amount above the button ("Total incl. delivery"). */
  totalLabel?: string;
  /** Formatted amount; the row hides without it. */
  total?: string;
  /** Quiet second button under the primary one. */
  secondaryLabel?: string;
  onSecondary?: () => void;
}
