import type { ProductCategory } from "@/constants/categories";

export interface ExploreScreenProps {
  /** Category to start discovery on (from a Home category tile). */
  initialCategory: ProductCategory | null;
  /**
   * Pushed (store Seller view, /browse): a back button beside the search and
   * no tab bar to clear. Omitted on the closet Explore tab.
   */
  onBack?: () => void;
}
