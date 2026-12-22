import type { ReactNode } from "react";

export interface CheckoutFrameProps {
  title: string;
  /** 1–3; shown as "1 / 3" on the right. */
  step?: number;
  onBack: () => void;
  /** The step's action (CheckoutDock) — last in the scroll, sunk to the bottom. */
  dock?: ReactNode;
  children: ReactNode;
}
