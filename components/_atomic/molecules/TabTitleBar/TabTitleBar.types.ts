import type { ReactNode } from "react";

export interface TabTitleBarProps {
  title: string;
  /** Round actions on the right (CircleIconButtons), in reading order. */
  actions?: ReactNode;
}
