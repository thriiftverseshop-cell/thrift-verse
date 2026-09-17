import type { StyleProp, ViewStyle } from "react-native";

export interface InfoCardProps {
  /** Caps label ("Shipping to"). */
  label: string;
  /** Caramel action on the right of the label ("Edit"). */
  actionLabel?: string;
  onAction?: () => void;
  /** Bold first line. */
  title: string;
  /** Detail lines under it; empty strings are skipped. */
  lines: string[];
  style?: StyleProp<ViewStyle>;
}
