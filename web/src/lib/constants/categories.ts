import { SEO_CATEGORIES } from '@/lib/seo/categories-seo'

/**
 * Fallback category list for the explore filters, used until the admin-managed
 * `categories` table loads (or if that fetch fails).
 *
 * Derived from SEO_CATEGORIES rather than hand-maintained: the hardcoded list
 * this replaced had drifted onto the retired names ('Accessories', 'Jewelry',
 * 'Home & Decor') and was missing five live categories, so a slow or failed
 * fetch showed shoppers a taxonomy that disagreed with the category pages.
 */
export const PRODUCT_CATEGORIES = SEO_CATEGORIES.map(
  (category) => category.label
)

export type ProductCategory = string
