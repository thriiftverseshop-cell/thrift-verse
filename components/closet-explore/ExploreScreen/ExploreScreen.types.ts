import type { ProductCategory } from "@/constants/categories";

export interface ExploreScreenProps {
  /** Category to start discovery on (from a Home category tile). */
  initialCategory: ProductCategory | null;
}
