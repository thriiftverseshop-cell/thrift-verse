import { SITE_URL } from '@/lib/seo/site'
import type { MetadataRoute } from 'next'

/**
 * Paths with nothing to index: transactional flows, query-driven result pages,
 * and the AI chat surfaces (which render no crawlable results).
 *
 * /discover already carries robots:noindex in its metadata, but a meta tag only
 * takes effect once the crawler has already fetched and rendered the page -
 * disallowing it here stops the fetch happening at all, which is what actually
 * saves crawl budget.
 */
const DISALLOW = [
  '/api/',
  '/checkout',
  '/checkout/',
  '/cart',
  '/order/',
  '/payment/',
  '/monitoring',
  '/discover',
  '/ask',
  '/smart-search',
  '/thrift-buddy',
  '/founder-circle',
  '/request/manage',
  '/delete-account',
  '/qr-redirect',
  // Filtered and sorted views of listing pages. Each query string is a separate
  // cached page, so a crawler following filter links multiplies one route into
  // an unbounded set of renders and cache reads. The unfiltered page carries
  // the content and is what the sitemap lists. Googlebot and Bingbot both
  // support the `*` wildcard.
  '/*?*',
]

/**
 * robots.txt paths are PREFIX matches, so `Disallow: /discover` above also
 * covers /discover-thriftverse. That campaign page is the destination for
 * every social bio link and must stay crawlable, so it is allowed back
 * explicitly - Google and Bing resolve a conflict by the most specific match.
 *
 * Campaign-scoped. The campaign has ended and the page is noindex since
 * 2026-12-10, but the Allow stays until Google has re-crawled it and dropped
 * it: a page blocked here can't be fetched, so its noindex would never be
 * seen and the URL would linger as "Indexed, though blocked by robots.txt".
 * Remove the entry once Search Console shows the URL as excluded.
 */
// Allow Next assets, including query URLs, for crawler rendering.
const ALLOW = ['/', '/discover-thriftverse', '/_next/']

/**
 * AI crawlers are named explicitly rather than left to fall through the '*'
 * rule. Being cited by an assistant is the point, and these agents look for an
 * explicit directive - stating the allowance removes the ambiguity.
 */
const AI_AGENTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ALLOW,
        disallow: DISALLOW,
      },
      ...AI_AGENTS.map((userAgent) => ({
        userAgent,
        allow: ALLOW,
        disallow: DISALLOW,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
