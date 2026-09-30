import type { StyleProp, ViewStyle } from "react-native";

export type StatusTone = "info" | "success" | "warning" | "error" | "neutral" | "deal";

export interface StatusBadgeProps {
  /** Shown in caps. */
  label: string;
  tone: StatusTone;
  style?: StyleProp<ViewStyle>;
}
