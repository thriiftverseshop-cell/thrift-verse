import type { Subcategory } from "@/lib/types/database";

export interface SubcategoryChipRowProps {
  /** The picked category's active sub-categories, in admin order. */
  options: Subcategory[];
  /** null = the whole category. */
  selected: string | null;
  onSelect: (subcategoryId: string | null) => void;
}
