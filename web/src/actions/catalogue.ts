'use server'

import { unstable_cache } from 'next/cache'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { resolveProfileCitySlug } from '@/lib/seo/locations'
import { SEO_CATALOGUE_TAG } from '@/lib/revalidate'
import type {
  CatalogueProduct,
  CatalogueStore,
  SeoCatalogue,
} from '@/lib/seo/catalogue-types'

/**
 * Explicit column lists, never `select('*')`.
 *
 * Every column fetched here is JSON-parsed out of the Data Cache and
 * re-serialised into the RSC payload on each render of the (dynamic) homepage,
 * then shipped to the browser. `*` was carrying the 384-float `embedding`
 * vector - ~85% of each product row - plus seller PII from `profiles`. See the
 * type comments in lib/seo/catalogue-types.
 *
 * Columns used only in the WHERE clause (`is_active`, `verification_status`,
 * `role`) are filtered on but not selected.
 */
const PRODUCT_COLUMNS = [
  'id',
  'store_id',
  'title',
  'description',
  'category',
  'price',
  'cover_image',
  'availability_count',
  'status',
  'condition',
  'details',
  'created_at',
  'updated_at',
].join(',')

const STORE_COLUMNS = [
  'id',
  'name',
  'bio',
  'address',
  'seller_data',
  'profile_image',
  'currency',
  'store_username',
  'is_verified',
  'created_at',
  'updated_at',
].join(',')

/**
 * Single catalogue fetch shared by every generated SEO landing page.
 *
 * Two things force the in-memory shape rather than a per-page SQL filter:
 *
 * 1. Sellers' `address` is unstructured free text, so city membership is
 *    resolved in TypeScript by the alias matcher in lib/seo/locations, not by a
 *    WHERE clause.
 * 2. The catalogue is small (hundreds of rows). One fetch per ISR revalidation
 *    beats one query per city x category page.
 *
 * Note the asymmetry between the two lists, which is deliberate:
 * - `products` covers every individually verified product, whatever its store's
 *   verification state, so city pages are backed by as much real inventory as
 *   possible.
 * - `stores` covers only verified stores, matching what /explore and the
 *   sitemap already promote.
 */
async function fetchSeoCatalogue(): Promise<SeoCatalogue> {
  const empty: SeoCatalogue = { products: [], stores: [], storeCity: {} }

  try {
    const supabase = createServiceRoleClient()

    const [productsResult, profilesResult] = await Promise.all([
      supabase
        .from('products')
        .select(PRODUCT_COLUMNS)
        .eq('is_active', true)
        .eq('verification_status', 'verified')
        .eq('status', 'available')
        .order('created_at', { ascending: false }),
      supabase
        .from('profiles')
        .select(STORE_COLUMNS)
        .eq('role', 'USER')
        .order('created_at', { ascending: false }),
    ])

    if (productsResult.error) {
      console.error('SEO catalogue: products fetch failed', productsResult.error)
    }
    if (profilesResult.error) {
      console.error('SEO catalogue: profiles fetch failed', profilesResult.error)
    }

    // The typed client cannot infer a row shape from a runtime column string,
    // so it falls back to GenericStringError; the cast restores the shape the
    // column list above actually returns.
    const rawProducts = (productsResult.data ?? []) as unknown as Omit<
      CatalogueProduct,
      'store'
    >[]
    const rawProfiles = (profilesResult.data ?? []) as unknown as CatalogueStore[]

    // store_id -> city slug, resolved once for every seller. Sellers we cannot
    // place are counted rather than silently dropped: an unresolved address
    // means that seller's products vanish from every city page, and without a
    // number here the only symptom is a city page that looks thinner than it
    // should.
    const storeCity: Record<string, string> = {}
    let unresolved = 0
    for (const profile of rawProfiles) {
      const slug = resolveProfileCitySlug(profile)
      if (slug) storeCity[profile.id] = slug
      else if (profile.address?.trim()) unresolved += 1
    }
    if (unresolved > 0) {
      console.warn(
        `SEO catalogue: ${unresolved}/${rawProfiles.length} sellers have an address that maps to no city page`
      )
    }

    const storeMap = new Map(rawProfiles.map((p) => [p.id, p]))

    const products: CatalogueProduct[] = rawProducts.map((product) => {
      const store = storeMap.get(product.store_id)
      return {
        ...product,
        store: store
          ? {
              id: store.id,
              name: store.name,
              store_username: store.store_username,
              currency: store.currency,
            }
          : null,
      }
    })

    const stores = rawProfiles.filter((p) => p.is_verified)

    return { products, stores, storeCity }
  } catch (error) {
    console.error('SEO catalogue: unexpected failure', error)
    return empty
  }
}

/**
 * Supabase project ref, so the cache key cannot be shared across databases.
 *
 * Without it, `.next/cache` - which deliberately survives rebuilds - happily
 * serves a snapshot fetched from a different project after the env vars change.
 * The symptom is nasty and non-obvious: listing pages render the old database's
 * products while product pages, which are not cached here, 404 because those
 * ids do not exist in the new one.
 */
const PROJECT_REF = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'unknown')
  .replace(/^https?:\/\//, '')
  .split('.')[0]

/**
 * The root route reads headers() for host dispatch, which makes it dynamic and
 * disables route-level ISR - so the cache lives here instead. One snapshot is
 * shared by the homepage and every generated landing page, held for an hour and
 * pushed fresh by revalidateCatalogue() on any product or profile change.
 */
const cachedSeoCatalogue = unstable_cache(
  fetchSeoCatalogue,
  ['seo-catalogue', PROJECT_REF],
  {
    revalidate: 3600,
    tags: [SEO_CATALOGUE_TAG],
  }
)

export async function getSeoCatalogue(): Promise<SeoCatalogue> {
  return cachedSeoCatalogue()
}
