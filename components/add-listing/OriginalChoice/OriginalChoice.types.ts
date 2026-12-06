import type { OriginalAnswer } from "@/lib/brands";

export interface OriginalChoiceProps {
  /** null until the seller answers. */
  value: OriginalAnswer | null;
  onChange: (value: OriginalAnswer) => void;
  /** Shown in red above the "copies aren't allowed" hint. */
  error?: string;
}
