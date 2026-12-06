import type { Authenticity, Profile } from '@/types/database'

/**
 * The product shape the catalogue carries.
 *
 * Deliberately NOT `ProductWithStore`. The catalogue is fetched once, held in
 * the Data Cache, and then serialised into the RSC payload of every homepage
 * render - so every column named here is JSON-parsed and re-serialised on each
 * request, and shipped to the browser. `select('*')` was pulling the 384-float
 * `embedding` vector with it: measured at ~4.7KB per product, ~85% of the row,
 * for a column nothing on the page reads.
 *
 * Add a field here only when something actually renders it.
 */
export type CatalogueProduct = {
  id: string
  store_id: string
  title: string
  description: string | null
  category: string
  price: number
  cover_image: string
  availability_count: number
  status: string
  condition: string | null
  details: Record<string, string | number | null>
  created_at: string
  updated_at: string
  // Thriftverse offers (app migrations 071 / 072): what the sale-price math
  // reads. Only present once those columns exist (see lib/db/offer-columns).
  category_id?: string | null
  subcategory_id?: string | null
  price_changed_at?: string | null
  // Brands (app migration 075): the picked brand, its name (kept by a trigger,
  // so a brand waiting for approval still shows), the seller's "Is it
  // original?" answer and a waiting sub-category's name. Absent before 075.
  brand_id?: string | null
  brand_name?: string | null
  authenticity?: Authenticity | null
  subcategory_name?: string | null
  store: Pick<Profile, 'id' | 'name' | 'store_username' | 'currency'> | null
}

/**
 * The seller shape the catalogue carries.
 *
 * Same reasoning as CatalogueProduct, with a sharper edge: `profiles` holds
 * seller PII and operational secrets - `phone_number`, `pan_number`,
 * `owner_id_image`, `pan_doc_image`, `payment_qr_image`, `revenue`,
 * `expo_push_tokens`. `select('*')` put all of it in the store grid's props,
 * which is a client component, so it was being serialised into the public RSC
 * payload of the marketplace homepage. Keep this list to what renders.
 *
 * `seller_data` is the structured onboarding blob; only `.district` is read,
 * by resolveProfileCitySlug. It is not on the `Profile` interface, hence the
 * explicit `unknown`.
 */
export type CatalogueStore = Pick<
  Profile,
  | 'id'
  | 'name'
  | 'bio'
  | 'address'
  | 'profile_image'
  | 'currency'
  | 'store_username'
  | 'is_verified'
  | 'is_founder'
  | 'listing_visible'
  | 'created_at'
  | 'updated_at'
> & { seller_data?: unknown }

/** One snapshot shared by every generated landing page - see actions/catalogue.ts. */
export interface SeoCatalogue {
  /** Active, verified, in-stock products with their store summary attached. */
  products: CatalogueProduct[]
  /** Verified seller stores - what the marketplace and store grids render. */
  stores: CatalogueStore[]
  /** store_id -> city slug, resolved from each seller's free-text address. */
  storeCity: Record<string, string>
}

export interface CityStats {
  productCount: number
  storeCount: number
}
