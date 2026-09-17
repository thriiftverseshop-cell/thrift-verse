import type { StyleProp, ViewStyle } from "react-native";

export interface ConditionChipProps {
  /** Raw `products.condition` value; the chip renders nothing when it's empty. */
  condition?: string | null;
  /** Placement from the parent (e.g. absolute over a photo). */
  style?: StyleProp<ViewStyle>;
}
