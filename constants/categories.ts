/**
 * Categories are admin-managed (the `categories` table, loaded into the
 * Redux store by fetchCategories), so there is no hardcoded list here any
 * more. A category is just its name.
 */
export type ProductCategory = string;

/** A route param as a category name, or null when it's empty. */
export function asProductCategory(value?: string): ProductCategory | null {
  const name = value?.trim();
  return name ? name : null;
}
