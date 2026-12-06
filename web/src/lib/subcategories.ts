/**
 * Sub-category helpers for the category pages, /shop and the product page
 * (app migration 071). Pure functions over the cached lists from
 * actions/categories.ts; no imports so they're easy to test.
 */

export interface SubcategoryLike {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
}

/** product id -> sub-category id, for live products that have one. */
export type ProductSubcategoryMap = Record<string, string>;

/** A category's sub-categories shoppers can pick: active ones, admin order. */
export function activeSubcategoriesOf<T extends SubcategoryLike>(
  subcategories: T[],
  categoryId: string | null | undefined
): T[] {
  if (!categoryId) return [];
  return subcategories
    .filter((sub) => sub.category_id === categoryId && sub.is_active)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

/** The ?sub= value as one of these sub-categories, or null. */
export function subcategoryBySlug<T extends SubcategoryLike>(
  subcategories: T[],
  slug: string | string[] | null | undefined
): T | null {
  const value = Array.isArray(slug) ? slug[0] : slug;
  if (!value) return null;
  return subcategories.find((sub) => sub.slug === value) ?? null;
}

/** Only the products in this sub-category (all of them with none picked). */
export function inSubcategory<P extends { id: string }>(
  products: P[],
  map: ProductSubcategoryMap,
  subcategoryId: string | null | undefined
): P[] {
  if (!subcategoryId) return products;
  return products.filter((product) => map[product.id] === subcategoryId);
}

/** How many of these products sit in each sub-category. */
export function countBySubcategory(
  products: { id: string }[],
  map: ProductSubcategoryMap
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const product of products) {
    const sub = map[product.id];
    if (sub) counts[sub] = (counts[sub] ?? 0) + 1;
  }
  return counts;
}

/**
 * The chips worth showing: sub-categories with stock here, plus the picked
 * one even when it's empty. None at all until some listing has one.
 */
export function chipSubcategories<T extends SubcategoryLike>(
  subcategories: T[],
  counts: Record<string, number>,
  selectedId: string | null | undefined
): T[] {
  return subcategories.filter((sub) => (counts[sub.id] ?? 0) > 0 || sub.id === selectedId);
}
