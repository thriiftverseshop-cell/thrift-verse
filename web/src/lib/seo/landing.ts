import type { ProductWithStore, Profile } from '@/types/database'
import type { CityStats, SeoCatalogue } from './catalogue-types'
import { productMatchesCategory, type SeoCategory } from './categories-seo'
import { NEPAL_CITIES } from './locations'

// Pure selectors over the single catalogue fetch.
//
// Everything here reads `catalogue.storeCity`, never resolveCitySlug directly:
// the alias matcher is a ~400-comparison scan per address, and the catalogue
// already ran it once for every seller. Calling it again here put that scan
// back on the render path of every page, including the dynamic homepage.

export function productsInCity(
  catalogue: SeoCatalogue,
  citySlug: string
): ProductWithStore[] {
  return catalogue.products.filter(
    (product) => catalogue.storeCity[product.store_id] === citySlug
  )
}

export function storesInCity(
  catalogue: SeoCatalogue,
  citySlug: string
): Profile[] {
  return catalogue.stores.filter(
    (store) => catalogue.storeCity[store.id] === citySlug
  )
}

export function productsInCategory(
  products: ProductWithStore[],
  category: SeoCategory
): ProductWithStore[] {
  return products.filter((product) =>
    productMatchesCategory(product.category, category)
  )
}

/** productCount / storeCount for every city, used for stat rows and link meta. */
export function cityStats(catalogue: SeoCatalogue): Record<string, CityStats> {
  const stats: Record<string, CityStats> = {}

  for (const city of NEPAL_CITIES) {
    stats[city.slug] = { productCount: 0, storeCount: 0 }
  }

  for (const product of catalogue.products) {
    const slug = catalogue.storeCity[product.store_id]
    if (slug && stats[slug]) stats[slug].productCount += 1
  }

  for (const store of catalogue.stores) {
    const slug = catalogue.storeCity[store.id]
    if (slug && stats[slug]) stats[slug].storeCount += 1
  }

  return stats
}

/** Product count per SEO category slug. */
export function categoryCounts(
  catalogue: SeoCatalogue,
  categories: SeoCategory[]
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const category of categories) {
    counts[category.slug] = productsInCategory(
      catalogue.products,
      category
    ).length
  }
  return counts
}

/** "3 sellers · 41 items" style summary, skipping zero values. */
export function formatInventorySentence(
  productCount: number,
  storeCount: number,
  cityName: string
): string {
  if (productCount === 0) {
    return `No ${cityName} sellers have listed anything just yet. This page fills in the moment the first one does.`
  }
  const items = `${productCount} ${productCount === 1 ? 'item' : 'items'}`
  if (storeCount === 0) {
    return `There ${productCount === 1 ? 'is' : 'are'} currently ${items} listed by sellers in and around ${cityName}.`
  }
  const sellers = `${storeCount} verified ${storeCount === 1 ? 'seller' : 'sellers'}`
  return `There ${productCount === 1 ? 'is' : 'are'} currently ${items} from ${sellers} in and around ${cityName}.`
}
