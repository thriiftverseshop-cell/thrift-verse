import type { ProductCategory } from "@/constants/categories";

export interface HomeCategoriesProps {
  /** Called with the tapped category, or undefined for "All". */
  onSelect: (category?: ProductCategory) => void;
}
