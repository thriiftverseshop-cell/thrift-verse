import type { ReactNode } from "react";

export interface CheckoutFrameProps {
  title: string;
  /** 1–3; shown as "1 / 3" on the right. */
  step?: number;
  onBack: () => void;
  /** Pinned under the scroll area (CheckoutDock). */
  dock?: ReactNode;
  children: ReactNode;
}
