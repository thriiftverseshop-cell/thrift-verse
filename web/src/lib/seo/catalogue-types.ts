import type { ProductWithStore, Profile } from '@/types/database'

/** One snapshot shared by every generated landing page - see actions/catalogue.ts. */
export interface SeoCatalogue {
  /** Active, verified, in-stock products with their store summary attached. */
  products: ProductWithStore[]
  /** Verified seller stores - what /explore and the store grids render. */
  stores: Profile[]
  /** store_id -> city slug, resolved from each seller's free-text address. */
  storeCity: Record<string, string>
}

export interface CityStats {
  productCount: number
  storeCount: number
}
