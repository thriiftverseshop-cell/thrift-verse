import type { ProductCategory } from "@/constants/categories";

export interface CategoryChipRowProps {
  /** null = All. */
  selected: ProductCategory | null;
  onSelect: (category: ProductCategory | null) => void;
  /** Only the categories that have departments (081) — while Women / Men / Kids is picked. */
  onlyDepartments?: boolean;
}
