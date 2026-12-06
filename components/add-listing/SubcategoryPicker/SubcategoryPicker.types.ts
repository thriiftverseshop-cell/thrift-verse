import type { Subcategory } from "@/lib/types/database";

export interface SubcategoryPickerProps {
  /** The chips to offer, in order (lib/categories subcategoryChoices). */
  options: Subcategory[];
  /** The picked sub-category id, or null. */
  value: string | null;
  onChange: (subcategoryId: string | null) => void;
  /** Shown under the chips in red — "Pick a sub-category". */
  error?: string;
  /** Shown under the chips while there's no error (e.g. on an old listing). */
  hint?: string;
  /**
   * Adds an "Other…" chip that asks for a name and calls this (075). Throw an
   * Error to show its message; resolve once the new one is picked. Leave out
   * before 075 is applied.
   */
  onSuggest?: (name: string) => Promise<void>;
}
