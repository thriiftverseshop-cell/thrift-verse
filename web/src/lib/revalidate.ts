import { BLOGS_CACHE_TAG } from '@/lib/blogs';
import { revalidatePath, revalidateTag } from 'next/cache';

/** Cache tag for the shared SEO catalogue snapshot (see actions/catalogue.ts). */
export const SEO_CATALOGUE_TAG = 'seo-catalogue';

/**
 * On-demand cache invalidation.
 *
 * The catalogue pages hold their ISR cache for a day (products for a week)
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
  safeRevalidate('/shop');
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
 * Several products changed in one operation - typically the items of a single
 * multi-item order, each decremented in turn.
 *
 * The catalogue is busted ONCE, not once per product. It used to be called
 * inside the caller's per-item loop, so a three-item order ran
 * revalidateCatalogue() three times: nine revalidatePath calls and three tag
 * purges for one purchase. Every purge forces the shared catalogue snapshot -
 * and with it all ~150 generated landing pages plus the 356-URL sitemap - to
 * be rebuilt on the next request to each. Doing that repeatedly for one order
 * is how a 1-hour ISR window ends up never being reached.
 *
 * The per-product path stays per product: those are genuinely different pages.
 */
export function revalidateProducts(productIds: string[]) {
  const unique = Array.from(new Set(productIds));
  for (const productId of unique) {
    safeRevalidate(`/product/${productId}`);
  }
  if (unique.length > 0) revalidateCatalogue();
}

/**
 * A single product changed (stock, price, details, verification).
 * Also refreshes the listings, since the product appears in those grids.
 */
export function revalidateProduct(productId: string) {
  revalidateProducts([productId]);
}

/**
 * One seller's storefront.
 *
 * Storefronts used to be served from the dynamically rendered root route, so
 * they were always fresh and there was nothing to push. They are now cached
 * (see app/store/[username]), which is what removed them from the per-request
 * render path - and that makes this call load-bearing: without it a sold item
 * would keep showing as available on the store's grid until the day-long
 * window lapsed, even though its product page had already corrected itself.
 */
export function revalidateStorefront(storeUsername: string) {
  if (!storeUsername) return;
  safeRevalidate(`/store/${storeUsername}`);
}

/**
 * A store's own pages, plus the shared listings it appears in.
 */
export function revalidateStore(storeUsername?: string) {
  if (storeUsername) revalidateStorefront(storeUsername);
  revalidateCatalogue();
}

/**
 * The journal changed (a post was written, edited, published, unpublished or
 * deleted in admin). Purges every cached blog read (lib/blogs-data.ts) and
 * the pages that show posts: /blogs, the post itself (old and new slug when
 * it was renamed), the home page's "Learn to thrift" and the sitemap.
 */
export function revalidateBlogs(slugs: (string | null | undefined)[] = []) {
  try {
    revalidateTag(BLOGS_CACHE_TAG, 'max');
  } catch (error) {
    console.error('Failed to revalidate the blogs tag:', error);
  }
  safeRevalidate('/blogs');
  for (const slug of new Set(slugs.filter((s): s is string => !!s))) {
    safeRevalidate(`/blogs/${slug}`);
  }
  safeRevalidate('/');
  safeRevalidate('/sitemap.xml');
}
