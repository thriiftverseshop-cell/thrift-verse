import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";

export interface ListGroupProps {
  /** Caps label above the list ("Money"). */
  label?: string;
  /** Right of the label (e.g. an "All" link). */
  action?: ReactNode;
  /** Rows; falsy children are skipped, and the group hides when none are left. */
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}
