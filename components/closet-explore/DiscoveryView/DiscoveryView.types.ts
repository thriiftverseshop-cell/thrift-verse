import type { ProductCategory } from "@/constants/categories";
import type React from "react";

export interface DiscoveryViewProps {
  category: ProductCategory | null;
  onSelectCategory: (category: ProductCategory | null) => void;
  /** Heart state per product. */
  isSaved: (productId: string) => boolean;
  onToggleSave: (productId: string) => void;
  /** Space kept clear for the floating tab bar. */
  bottomPadding: number;
  /** Scrolls with the mosaic, above it (the Explore ad banner). */
  header?: React.ReactNode;
}
