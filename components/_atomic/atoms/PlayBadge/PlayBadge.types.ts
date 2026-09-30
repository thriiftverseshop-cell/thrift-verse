import type { StyleProp, ViewStyle } from "react-native";

export interface PlayBadgeProps {
  /** Diameter in px. Default 26. */
  size?: number;
  /** Placement from the parent (e.g. absolute over a thumbnail). */
  style?: StyleProp<ViewStyle>;
}
