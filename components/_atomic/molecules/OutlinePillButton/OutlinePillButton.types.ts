import type { LineIconName } from "@/components/_atomic/atoms";
import type { StyleProp, ViewStyle } from "react-native";

export interface OutlinePillButtonProps {
  label: string;
  /** Glyph before the label. */
  icon?: LineIconName;
  onPress: () => void;
  /** "solid" fills it with ink for the one action that leads — Follow. Default "outline". */
  variant?: "outline" | "solid";
  /** Sizing from the parent — e.g. flex: 1 to share a row. */
  style?: StyleProp<ViewStyle>;
}
