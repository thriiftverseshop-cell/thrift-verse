import { NextResponse, type NextRequest } from 'next/server'
import { getStorefrontUrl, getSubDomain } from '@/utils/domainHelpers'
import { SITE_URL } from '@/lib/seo/site'

/**
 * Collapses storefront subdomains onto the canonical origin for shared pages.
 *
 * Wildcard DNS points every *.thriftverse.shop host at this one app, and there
 * is no rewrite layer - so before this proxy, the exact same product page was
 * reachable at both www.thriftverse.shop/product/X and at
 * anystore.thriftverse.shop/product/X, for every one of the ~110 storefronts.
 * That is a duplicate-content surface in the thousands held together only by
 * hand-written canonical tags, and it burns crawl budget that a catalogue of a
 * few hundred products cannot spare.
 *
 * A storefront subdomain now serves exactly one thing - its own store page at
 * '/'. Everything else 308s to www.
 *
 * Deliberately NOT redirected (see HOST_AGNOSTIC): payment callbacks, order
 * receipts, cart and checkout. Those are functional, robots-disallowed routes,
 * and cart state lives in origin-scoped localStorage - bouncing a shopper
 * mid-checkout to a different origin would silently empty their cart. They are
 * excluded from indexing by robots.txt rather than by redirect.
 *
 * File convention: this is `proxy.ts`, not `middleware.ts`. Next 16 renamed the
 * convention and warns on the old name; the two files cannot coexist (the build
 * throws if both are present). The exported function must be named `proxy` -
 * the runtime resolves `(isProxy ? mod.proxy : mod.middleware) || mod.default`.
 */

const HOST_AGNOSTIC = [
  /^\/api\//,
  /^\/monitoring/,
  /^\/payment\//,
  /^\/order\//,
  /^\/checkout/,
  /^\/cart/,
  /^\/track-order/,
]

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const host = request.headers.get('host') || ''
  const subdomain = getSubDomain(host)

  // `/store/<username>` is an internal path, not an address. It exists because
  // the storefront needs a cacheable route with its username in the path, and
  // the rewrite below is what puts it there. Anyone arriving at it directly -
  // a crawler that guessed it, a pasted link - is sent to the real address.
  //
  // Checked before the host logic so it holds on every host. On a subdomain it
  // resolves in one hop: /store/x 308s to x.thriftverse.shop/, which is a
  // storefront root and gets rewritten, not redirected again.
  const storeMatch = pathname.match(/^\/store\/([^/]+)\/?$/)
  if (storeMatch) {
    return NextResponse.redirect(getStorefrontUrl(storeMatch[1]), 308)
  }

  if (subdomain === '') {
    // The marketplace feed moved from '/' to /shop when '/' became the
    // homepage. Links shared before that (and Google's sitelinks search box,
    // until it re-reads the WebSite schema) still carry the feed's params, so
    // they follow it. Checked here, ahead of the cache, so '/' stays static.
    if (
      pathname === '/' &&
      ['q', 'category', 'tab'].some((key) => request.nextUrl.searchParams.has(key))
    ) {
      return NextResponse.redirect(new URL(`/shop${search}`, request.url), 308)
    }
    return NextResponse.next()
  }

  // The storefront root is the one page a subdomain legitimately serves, and
  // this rewrite is what makes it cacheable.
  //
  // A rewrite, not a redirect: the reader stays on <store>.thriftverse.shop
  // and that is what the page's canonical declares, so the subdomain remains
  // the store's only indexable address. The rewrite is invisible to crawlers.
  //
  // It lives here rather than in the page because middleware runs ahead of the
  // cache. The root route used to read the Host header itself, which made it
  // dynamic and forced a fresh server render for www and all ~110 storefronts
  // on every single request.
  if (pathname === '/') {
    return NextResponse.rewrite(new URL(`/store/${subdomain}`, request.url))
  }

  if (HOST_AGNOSTIC.some((pattern) => pattern.test(pathname))) {
    return NextResponse.next()
  }

  return NextResponse.redirect(`${SITE_URL}${pathname}${search}`, 308)
}

export const config = {
  // Skip Next internals, the Sentry tunnel, and anything with a file extension
  // (favicon, images, fonts, robots.txt, sitemap.xml) so static assets are never
  // routed through a redirect.
  //
  // The proxy runs on the Node runtime, so every invocation is billed as Fluid
  // Active CPU. On the main site it has almost nothing to do - only the two
  // cases below - so www/apex traffic (the vast majority, including every RSC
  // prefetch) is excluded here instead of being run through the function just
  // to be waved through. Storefront subdomains, previews and localhost still
  // match the catch-all and get the full logic.
  matcher: [
    // Storefront subdomains, previews and local dev: everything.
    {
      source: '/((?!_next/|monitoring|.*\\.[\\w]+$).*)',
      missing: [{ type: 'host', value: '(www\\.)?thriftverse\\.shop' }],
    },
    // Main site, case 1: /store/<username> is internal and must 308 away.
    { source: '/store/:username' },
    // Main site, case 2: legacy '/?q=' style links forward to /shop.
    { source: '/', has: [{ type: 'query', key: 'q' }] },
    { source: '/', has: [{ type: 'query', key: 'category' }] },
    { source: '/', has: [{ type: 'query', key: 'tab' }] },
  ],
}
