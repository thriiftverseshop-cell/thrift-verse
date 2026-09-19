export interface MetricTileProps {
  /** Shown in caps above the number ("This month"). */
  label: string;
  /** Already formatted ("Rs 3,196", "12"). */
  value: string;
  /** Quiet line under the number ("4 sales", "clears on delivery"). */
  hint?: string;
  /** Colours the number: "warning" for money on hold, "error" for refunds. Default "default" (ink). */
  tone?: "default" | "success" | "warning" | "error";
  /** Makes the tile a button. */
  onPress?: () => void;
}
