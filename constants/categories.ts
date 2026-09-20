// Product categories - keep in sync with web/src/lib/constants/categories.ts
export const PRODUCT_CATEGORIES = [
  'Clothing',
  'Shoes',
  'Accessories',
  'Bags',
  'Jewelry',
  'Home & Decor',
  'Electronics',
  'Books',
  'Other',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** A route param as a category, or null when it isn't one. */
export function asProductCategory(value?: string): ProductCategory | null {
  return (PRODUCT_CATEGORIES as readonly string[]).includes(value ?? '') ? (value as ProductCategory) : null;
}
