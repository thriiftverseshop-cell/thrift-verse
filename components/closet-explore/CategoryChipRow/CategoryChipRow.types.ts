import type { ProductCategory } from "@/constants/categories";

export interface CategoryChipRowProps {
  /** null = All. */
  selected: ProductCategory | null;
  onSelect: (category: ProductCategory | null) => void;
}
