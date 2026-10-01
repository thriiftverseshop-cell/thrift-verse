import type { ProductCategory } from "@/constants/categories";
import type { ExploreTab } from "@/hooks/useExploreState";
import type { ShoppingPicks } from "@/lib/shopping-preferences";

export interface ExploreScreenProps {
  /** Category to start discovery on (from a Home category tile). */
  initialCategory: ProductCategory | null;
  /** The buyer's picks to start discovery on ("Picked for you › See all"). */
  initialPicks?: ShoppingPicks | null;
  /**
   * Pushed (store Seller view, /browse): a back button beside the search and
   * no tab bar to clear. Omitted on the closet Explore tab.
   */
  onBack?: () => void;
  /** Results tab to land on once something is typed — the Reels search opens on "reels". */
  initialTab?: ExploreTab;
  /** Open with the keyboard up, as the Reels tab's search icon does. */
  autoFocus?: boolean;
}
