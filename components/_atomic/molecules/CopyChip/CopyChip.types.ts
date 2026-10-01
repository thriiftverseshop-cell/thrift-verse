import type { StyleProp, ViewStyle } from "react-native";

export interface CopyChipProps {
  /** Caps label ("Tracking ID"). */
  label: string;
  /** What gets copied and shown. */
  value: string;
  style?: StyleProp<ViewStyle>;
}
