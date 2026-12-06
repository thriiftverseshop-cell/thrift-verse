import type { StyleProp, ViewStyle } from "react-native";

export interface CalloutCardProps {
  title: string;
  description: string;
  /** Text on the small ink button ("Open"). */
  actionLabel: string;
  onPress: () => void;
  /** Card overrides — e.g. marginHorizontal: 0 inside a list that already has the gutter. */
  style?: StyleProp<ViewStyle>;
}
