import type { LineIconName } from "@/components/_atomic/atoms";

export interface EmptyStateProps {
  /** Glyph in the grey disc. Default "search". */
  icon?: LineIconName;
  title: string;
  description?: string;
}
