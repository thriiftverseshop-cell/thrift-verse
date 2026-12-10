import type { SavedProductInfo } from "@/hooks/useSavedProducts";
import type { ProductCategory } from "@/constants/categories";
import type { ShopDepartment } from "@/lib/departments";
import type { ShoppingPicks } from "@/lib/shopping-preferences";
import type React from "react";

export interface DiscoveryViewProps {
  category: ProductCategory | null;
  onSelectCategory: (category: ProductCategory | null) => void;
  /** Women / Men / Kids (081), or null for everyone. Shared with the search results. */
  department: ShopDepartment | null;
  onSelectDepartment: (department: ShopDepartment | null) => void;
  /** The buyer's picks, shown as removable chips in place of the category row. */
  picks: ShoppingPicks | null;
  /** null once the last pick chip is removed — back to the category row. */
  onChangePicks: (picks: ShoppingPicks | null) => void;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string, product?: SavedProductInfo) => void;
  /** Space kept clear for the floating tab bar. */
  bottomPadding: number;
  /** Scrolls with the mosaic, above it (the Explore ad banner). */
  header?: React.ReactNode;
}
