import type { ReactNode } from "react";

export interface BackTopBarProps {
  title: string;
  onBack: () => void;
  /** Action on the right; the slot keeps its width either way. */
  right?: ReactNode;
}
