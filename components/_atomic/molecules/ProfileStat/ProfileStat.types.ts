export interface ProfileStatProps {
  value: number;
  /** Shown in caps under the number. */
  label: string;
  /** Makes the stat a button — "Sold" opens Earnings. */
  onPress?: () => void;
}
