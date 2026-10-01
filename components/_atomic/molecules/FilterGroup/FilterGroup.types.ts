import type React from "react";

export interface FilterGroupProps {
  /** Caps label above the options ("SIZE"). */
  label: string;
  children: React.ReactNode;
  /** Wrap children into rows (chips). Default true. */
  wrap?: boolean;
}
