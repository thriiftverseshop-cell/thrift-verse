'use server'

import { unstable_cache } from 'next/cache'
import {
  PRODUCT_CARD_COLUMNS,
  STORE_PROFILE_COLUMNS,
} from '@/lib/db/columns'
import { createServiceRoleClient } from '@/lib/supabase/server'
import {
  selectWithBrandColumns,
  selectWithOfferColumns,
} from '@/lib/db/offer-columns'
import { fetchAllRows } from '@/lib/db/fetch-all-rows'
import { resolveProfileCitySlug } from '@/lib/seo/locations'
import { SEO_CATALOGUE_TAG } from '@/lib/revalidate'
import { isSellerVisible } from '@/lib/seller-visibility'
import type {
  CatalogueProduct,
  CatalogueStore,
  SeoCatalogue,
} from '@/lib/seo/catalogue-types'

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
 * The two lists:
 * - `products` covers every verified, in-stock product whose seller buyers may
 *   see (`listing_visible`: closets always, stores once verified) - the same
 *   set the app lists, so web and app never disagree on what is for sale.
 * - `stores` covers only verified stores, matching what /explore and the
 *   sitemap already promote.
 */
async function fetchSeoCatalogue(): Promise<SeoCatalogue> {
  const empty: SeoCatalogue = { products: [], stores: [], storeCity: {} }

  try {
    const supabase = createServiceRoleClient()

    const [productsResult, profilesResult] = await Promise.all([
      // Plus the Thriftverse-offer columns once migrations 071/072 add them,
      // and the brand columns once 075 does.
      selectWithOfferColumns(PRODUCT_CARD_COLUMNS, (withOffers) =>
        selectWithBrandColumns(withOffers, (columns) =>
          fetchAllRows((from, to) =>
            supabase
              .from('products')
              .select(columns)
              .eq('is_active', true)
              .eq('verification_status', 'verified')
              .eq('status', 'available')
              // status can lag behind stock - a sold-out listing may still say "available".
              .gt('availability_count', 0)
              .order('created_at', { ascending: false })
              .order('id')
              .range(from, to)
          )
        )
      ),
      // Every seller, not just the first page: a product whose seller is missing
      // here loses its store (name, currency, district) and its visibility gate.
      fetchAllRows((from, to) =>
        supabase
          .from('profiles')
          .select(STORE_PROFILE_COLUMNS)
          .eq('role', 'USER')
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to)
      ),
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

    // Unverified stores' listings stay hidden from buyers, as in the app.
    const visibleProducts = rawProducts.filter((product) =>
      isSellerVisible(storeMap.get(product.store_id))
    )

    const products: CatalogueProduct[] = visibleProducts.map((product) => {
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
 * shared by the homepage and every generated landing page, held for a day and
 * pushed fresh by revalidateCatalogue() on any product or profile change.
 */
const cachedSeoCatalogue = unstable_cache(
  fetchSeoCatalogue,
  ['seo-catalogue-v2', PROJECT_REF],
  {
    revalidate: 86400,
    tags: [SEO_CATALOGUE_TAG],
  }
)

export async function getSeoCatalogue(): Promise<SeoCatalogue> {
  return cachedSeoCatalogue()
}
