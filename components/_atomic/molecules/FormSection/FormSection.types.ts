import type { ReactNode } from "react";

export interface FormSectionProps {
  /** Caps label above the fields ("Contact"). */
  label: string;
  /** One quiet line under the label. */
  hint?: string;
  children: ReactNode;
}
