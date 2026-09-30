export interface ReelThumbCardProps {
  thumbnailUri: string;
  /** Price of the tagged item; the chip is hidden when absent. */
  price?: number;
  onPress: () => void;
  accessibilityLabel?: string;
}
