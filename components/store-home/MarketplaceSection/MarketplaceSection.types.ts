import type { ProductWithStore } from "@/lib/types/database";

export interface MarketplaceSectionProps {
  products: ProductWithStore[];
  loading: boolean;
  onOpenProduct: (product: ProductWithStore) => void;
  onExplore: () => void;
}
