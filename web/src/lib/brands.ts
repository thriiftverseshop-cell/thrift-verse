/**
 * Brand helpers for /shop, the category pages, the product page, the cards
 * and the cart (app migration 075). Pure functions over the cached brand list
 * from actions/brands.ts and the catalogue's products; no imports so they're
 * easy to test.
 *
 * Before 075 there are no brands and no brand columns: every helper then
 * falls back to what the site did before (the seller's free-text brand
 * answer in `details`, no brand pills).
 */

export interface BrandLike {
  id: string;
  name: string;
  slug: string;
}

/** What these helpers read off a product. All optional: absent before 075. */
export interface BrandedProduct {
  brand_id?: string | null;
  brand_name?: string | null;
  details?: Record<string, string | number | null> | null;
}

export type Authenticity = 'original' | 'unbranded' | 'not_sure';

/** How many brand pills show before "More brands". */
export const TOP_BRAND_COUNT = 12;

/**
 * The listing questions that used to ask for the brand as free text, most
 * specific first. 075 replaced them with the brand picker, but older listings
 * still carry the answers.
 */
export const LEGACY_BRAND_KEYS = [
  'brand',
  'brand_model',
  'product_name_brand',
  'toy_name_brand',
  'brand_type',
] as const;

const text = (value: unknown): string | null =>
  value != null && String(value).trim() ? String(value).trim() : null;

/** The database's slug rule for brand names (075), for links and lookups. */
export function brandSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Which legacy details key the shown brand came from, if any. */
export function legacyBrandKey(product: BrandedProduct): string | null {
  if (text(product.brand_name)) return null;
  return LEGACY_BRAND_KEYS.find((key) => text(product.details?.[key])) ?? null;
}

/**
 * The brand to show for a listing: the picked brand (075), else the seller's
 * old free-text answer. `legacyKeys: false` reads only `details.brand`, for
 * places too small for "Nike Air Max 90"-style answers (cards, cart).
 */
export function productBrandName(
  product: BrandedProduct,
  { legacyKeys = true }: { legacyKeys?: boolean } = {}
): string | null {
  const picked = text(product.brand_name);
  if (picked) return picked;
  if (!legacyKeys) return text(product.details?.brand);
  const key = legacyBrandKey(product);
  return key ? text(product.details?.[key]) : null;
}

/** The plain-English authenticity line, or null when the seller didn't say. */
export function authenticityLabel(value: string | null | undefined): string | null {
  switch (value) {
    case 'original':
      return 'Original';
    case 'unbranded':
      return 'Unbranded / Local';
    case 'not_sure':
      return "Seller isn't sure it's original";
    default:
      return null;
  }
}

/** The ?brand= value as one of these brands, or null. */
export function brandBySlug<T extends BrandLike>(
  brands: T[],
  slug: string | string[] | null | undefined
): T | null {
  const value = Array.isArray(slug) ? slug[0] : slug;
  if (!value) return null;
  return brands.find((brand) => brand.slug === value) ?? null;
}

/** Only this brand's products (all of them with none picked). */
export function inBrand<P extends BrandedProduct>(
  products: P[],
  brandId: string | null | undefined
): P[] {
  if (!brandId) return products;
  return products.filter((product) => product.brand_id === brandId);
}

/** How many of these products carry each brand. */
export function countByBrand(products: BrandedProduct[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const product of products) {
    const id = product.brand_id;
    if (id) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

/**
 * The brand pills worth showing: brands with stock here, most stock first
 * (then A–Z), plus the picked one even when it's empty. Brands not in the
 * list (waiting for approval) never get a pill.
 */
export function chipBrands<T extends BrandLike>(
  brands: T[],
  counts: Record<string, number>,
  selectedId: string | null | undefined
): T[] {
  return brands
    .filter((brand) => (counts[brand.id] ?? 0) > 0 || brand.id === selectedId)
    .sort(
      (a, b) =>
        (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || a.name.localeCompare(b.name)
    );
}

/**
 * The first `limit` pills and the rest, for "More brands". The picked brand
 * always stays in the first group, taking the last place if it has to.
 */
export function splitTopBrands<T extends BrandLike>(
  chips: T[],
  selectedId: string | null | undefined,
  limit: number = TOP_BRAND_COUNT
): { top: T[]; more: T[] } {
  if (chips.length <= limit) return { top: chips, more: [] };
  const top = chips.slice(0, limit);
  const selected = selectedId ? chips.find((brand) => brand.id === selectedId) : undefined;
  if (selected && !top.includes(selected)) top[limit - 1] = selected;
  return { top, more: chips.filter((brand) => !top.includes(brand)) };
}

/** Whether a search query matches the listing's brand. */
export function brandMatchesSearch(product: BrandedProduct, query: string): boolean {
  const needle = query.toLowerCase().trim();
  if (!needle) return false;
  return Boolean(text(product.brand_name)?.toLowerCase().includes(needle));
}
