import type { BrandCount } from "@/lib/brands";

export interface BrandChipRowProps {
  /** Brands of the listings on show, most listings first (get_brand_counts). */
  brands: BrandCount[];
  /** null = every brand. */
  selected: string | null;
  onSelect: (brandId: string | null) => void;
}
