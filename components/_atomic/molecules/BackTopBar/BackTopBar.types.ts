import type { ReactNode } from "react";

export interface BackTopBarProps {
  title: string;
  /** Omit on a screen with no back — a tab — and the slot stays empty. */
  onBack?: () => void;
  /** Action on the right; the slot keeps its width either way. */
  right?: ReactNode;
}
