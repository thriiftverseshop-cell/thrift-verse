/**
 * Cache Configuration Reference
 *
 * Documentation for Next.js ISR (Incremental Static Regeneration) revalidation
 * times used across the application.
 *
 * IMPORTANT: Next.js requires `revalidate` exports to be literal number values,
 * not imported constants. This file serves as documentation and reference.
 * When updating revalidation times, update both this file AND the page files.
 *
 * @see https://nextjs.org/docs/app/building-your-application/data-fetching/incremental-static-regeneration
 *
 * Current Configuration:
 * ----------------------
 * | Page Type      | Value | Files                                    |
 * |----------------|-------|------------------------------------------|
 * | Landing        | none  | /home/page.tsx (static, fetches nothing) |
 * | Listing pages  | 24h   | /page.tsx, /discover, SEO landing pages  |
 * | Store pages    | 24h   | /store/[username]/page.tsx               |
 * | Product pages  | 7d    | /product/[id]/page.tsx                   |
 * | Sitemap        | 6h    | /sitemap.ts                              |
 * | Static pages   | none  | /faqs, /terms, /privacy, etc.            |
 *
 * Why the windows are long
 * ------------------------
 * A `revalidate` window is not "how fresh the page is" - it is "how often Next
 * rewrites this page's cache entry, forever, whether or not anything changed".
 * On Vercel every rewrite is a billed ISR write. A page on a 60s window that
 * receives steady traffic costs ~43,000 writes a month on its own, which is
 * where this project's free-tier ISR budget went.
 *
 * Freshness is therefore handled by pushing, not polling. See
 * `/src/lib/revalidate.ts` and `/src/app/api/revalidate/route.ts`: order
 * placement and the Supabase webhook on `products`/`profiles` invalidate the
 * affected paths on change, so updates land in seconds while the windows above
 * act only as a backstop.
 *
 * Watch out for
 * -------------
 * Reading `headers()` or `cookies()` anywhere in a route - including inside
 * `generateMetadata` - silently opts that route out of static rendering, and
 * its `revalidate` export becomes dead code. `/product/[id]` was rendering on
 * every request for exactly this reason. Verify with `next build`: routes
 * marked `f (Dynamic)` are server-rendered per request and never cached.
 */

/** Listing pages (/, /discover, SEO landing pages): 24 hours */
export const REVALIDATE_LISTING = 86400

/** Product detail pages: 7 days, pushed on change */
export const REVALIDATE_PRODUCT = 604800

/** Store/profile pages: 24 hours, pushed on change */
export const REVALIDATE_STORE = 86400

/** Sitemap: 6 hours */
export const REVALIDATE_SITEMAP = 21600

/** Static content pages: 1 hour */
export const REVALIDATE_STATIC = 3600
