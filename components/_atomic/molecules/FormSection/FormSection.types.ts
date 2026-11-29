import type { ReactNode } from "react";

export interface FormSectionProps {
  /** Caps label above the fields ("Contact"). Optional — leave it off when the fields' own labels are enough. */
  label?: string;
  /** One quiet line under the label. */
  hint?: string;
  children: ReactNode;
}
