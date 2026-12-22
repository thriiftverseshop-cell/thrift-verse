import { brandNameOf } from '@/lib/brands'
import type {
  CatalogueProduct,
  CatalogueStore,
} from '@/lib/seo/catalogue-types'

// Sort options for products
export type ProductSortOption = 'newest' | 'price-low' | 'price-high' | 'name-az' | 'name-za'

// Sort options for stores
export type StoreSortOption = 'newest' | 'name-az' | 'name-za'

// Price range filter
export interface PriceRange {
  min: number
  max: number
}

/**
 * Sort products based on selected option
 */
export function sortProducts(
  products: CatalogueProduct[],
  sortBy: ProductSortOption
): CatalogueProduct[] {
  const sorted = [...products]

  switch (sortBy) {
    case 'newest':
      return sorted.sort((a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
    case 'price-low':
      return sorted.sort((a, b) => a.price - b.price)
    case 'price-high':
      return sorted.sort((a, b) => b.price - a.price)
    case 'name-az':
      return sorted.sort((a, b) => a.title.localeCompare(b.title))
    case 'name-za':
      return sorted.sort((a, b) => b.title.localeCompare(a.title))
    default:
      return sorted
  }
}

/**
 * Sort stores based on selected option
 */
export function sortStores(
  stores: CatalogueStore[],
  sortBy: StoreSortOption
): CatalogueStore[] {
  const sorted = [...stores]

  switch (sortBy) {
    case 'newest':
      return sorted.sort((a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
    case 'name-az':
      return sorted.sort((a, b) =>
        (a.name || a.store_username).localeCompare(b.name || b.store_username)
      )
    case 'name-za':
      return sorted.sort((a, b) =>
        (b.name || b.store_username).localeCompare(a.name || a.store_username)
      )
    default:
      return sorted
  }
}

/**
 * Squashes text for search: lowercase, with spaces and ASCII punctuation gone
 * ("T-Shirt" → "tshirt"). Non-ASCII, such as Devanagari, is kept as typed.
 * The app does the same (lib/explore-search.ts, migration 089).
 */
function squash(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\u{80}-\u{10FFFF}]+/gu, '')
}

/**
 * The words a listing must all contain, in any order. "t shirt" and "t-shirt"
 * become "tshirt" (a lone letter joins the next word), and a plural loses its
 * "s" so "tshirts" finds "tshirt" ("dress" keeps its "ss"). Same rules as the
 * app's searchWords in lib/explore-search.ts.
 */
export function searchWords(query: string): string[] {
  const tokens = query.split(/\s+/).map(squash).filter(Boolean)
  const words: string[] = []
  for (let i = 0; i < tokens.length; i++) {
    let word = tokens[i]
    while (word.length === 1 && i + 1 < tokens.length) word += tokens[++i]
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) word = word.slice(0, -1)
    words.push(word)
  }
  return [...new Set(words)]
}

/**
 * Filter products by search query: every word must appear somewhere in the
 * title, description, category, store name or @handle, or brand — in any
 * order, ignoring spaces and hyphens, so "tshirt" finds "T-Shirt green".
 */
export function filterProductsBySearch(
  products: CatalogueProduct[],
  query: string
): CatalogueProduct[] {
  const words = searchWords(query)
  if (!words.length) return products

  return products.filter((product) => {
    const haystack = squash(
      [
        product.title,
        product.description,
        product.category,
        product.store?.name,
        product.store?.store_username,
        brandNameOf(product),
      ].join(' ')
    )
    return words.every((word) => haystack.includes(word))
  })
}

/**
 * Filter stores by search query
 */
export function filterStoresBySearch(
  stores: CatalogueStore[],
  query: string
): CatalogueStore[] {
  if (!query.trim()) return stores

  const searchLower = query.toLowerCase().trim()

  return stores.filter((store) => {
    const nameMatch = store.name?.toLowerCase().includes(searchLower)
    const usernameMatch = store.store_username?.toLowerCase().includes(searchLower)
    const bioMatch = store.bio?.toLowerCase().includes(searchLower)

    return nameMatch || usernameMatch || bioMatch
  })
}

/**
 * Filter products by category
 */
export function filterProductsByCategory(
  products: CatalogueProduct[],
  categories: string[]
): CatalogueProduct[] {
  if (categories.length === 0) return products

  return products.filter((product) => categories.includes(product.category))
}

/**
 * Filter products by price range
 */
export function filterProductsByPriceRange(
  products: CatalogueProduct[],
  priceRange: PriceRange | null
): CatalogueProduct[] {
  if (!priceRange) return products

  return products.filter((product) => {
    return product.price >= priceRange.min && product.price <= priceRange.max
  })
}

/**
 * Filter products by availability
 */
export function filterProductsByAvailability(
  products: CatalogueProduct[],
  inStock: boolean
): CatalogueProduct[] {
  if (!inStock) return products

  return products.filter((product) => product.availability_count > 0)
}

/**
 * Get unique categories from products
 */
export function getUniqueCategories(products: CatalogueProduct[]): string[] {
  const categories = new Set(products.map((p) => p.category))
  return Array.from(categories).sort()
}

/**
 * Get price range from products
 */
export function getPriceRange(products: CatalogueProduct[]): PriceRange {
  if (products.length === 0) {
    return { min: 0, max: 0 }
  }

  const prices = products.map((p) => p.price)
  return {
    min: Math.min(...prices),
    max: Math.max(...prices)
  }
}

/**
 * Debounce function for search inputs
 */
export function debounce<T extends (...args: never[]) => void>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout

  return function (this: unknown, ...args: Parameters<T>) {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => func.apply(this, args), delay)
  }
}
