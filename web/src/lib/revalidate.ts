import { revalidatePath, revalidateTag } from 'next/cache';

/** Cache tag for the shared SEO catalogue snapshot (see actions/catalogue.ts). */
export const SEO_CATALOGUE_TAG = 'seo-catalogue';

/**
 * On-demand cache invalidation.
 *
 * The catalogue pages hold their ISR cache for an hour (products for a day)
 * instead of the 60s/30s windows they used to, because a short window makes
 * every cached page rewrite itself on a timer whether or not anything changed
 * - which is what pushed this project past Vercel's ISR write allowance.
 *
 * Freshness is bought back here instead: anything that mutates catalogue data
 * pushes the affected paths, so a change lands in seconds rather than being
 * discovered by a poll. This is both cheaper and *fresher* than the old setup.
 *
 * Every helper is safe to call from a server action or route handler and
 * never throws - a failed revalidation must not fail the purchase or write
 * that triggered it.
 */

function safeRevalidate(path: string, type?: 'page' | 'layout') {
  try {
    revalidatePath(path, type);
  } catch (error) {
    // Non-fatal: the page will still correct itself when its TTL lapses.
    console.error(`Failed to revalidate ${path}:`, error);
  }
}

/** Listing surfaces that render the catalogue as a whole. */
export function revalidateCatalogue() {
  safeRevalidate('/');
  safeRevalidate('/discover');
  safeRevalidate('/sitemap.xml');

  // The generated landing pages (home, /thrift/[category],
  // /thrift-store/[city], and the city x category combos) all read one shared
  // catalogue snapshot rather than querying per page, so busting that tag is
  // what actually refreshes them - revalidatePath on each generated route would
  // mean enumerating every city x category combination.
  try {
    // Next 16 requires a cache-life profile; 'max' purges every entry carrying
    // the tag regardless of how long it was meant to live.
    revalidateTag(SEO_CATALOGUE_TAG, 'max');
  } catch (error) {
    console.error('Failed to revalidate the SEO catalogue tag:', error);
  }
}

/**
 * A single product changed (stock, price, details, verification).
 * Also refreshes the listings, since the product appears in those grids.
 */
export function revalidateProduct(productId: string) {
  safeRevalidate(`/product/${productId}`);
  revalidateCatalogue();
}

/**
 * A store's own pages. Storefronts are served from the subdomain root, which
 * is dynamically rendered, so only the shared listings need pushing today -
 * kept as its own helper so the call sites read correctly if that changes.
 */
export function revalidateStore() {
  revalidateCatalogue();
}
