import type { StyleProp, ViewStyle } from "react-native";

export interface SaveHeartProps {
  saved: boolean;
  onPress: () => void;
  /** Diameter in px. Default 34. */
  size?: number;
  /** Placement from the parent (e.g. absolute over a photo). */
  style?: StyleProp<ViewStyle>;
}
