import type { ProductWithStore } from "@/lib/types/database";

export interface ProductRailSectionProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  products: ProductWithStore[];
  /** Shows skeleton cards; the section hides itself when loaded and empty. */
  loading: boolean;
  onPressProduct: (product: ProductWithStore) => void;
}
