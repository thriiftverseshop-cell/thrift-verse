import type { StyleProp, ViewStyle } from "react-native";

export interface CoinBadgeProps {
  /** Diameter in px. The "TC" mark scales with it. Default 18. */
  size?: number;
  /** Placement or a ring/shadow from the parent. */
  style?: StyleProp<ViewStyle>;
}
