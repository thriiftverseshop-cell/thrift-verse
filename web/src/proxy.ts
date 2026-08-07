import { NextResponse, type NextRequest } from 'next/server'
import { getSubDomain } from '@/utils/domainHelpers'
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

  // Main domain: nothing to rewrite. The root route dispatches on the Host
  // header itself, so the marketplace is already served here.
  if (subdomain === '') return NextResponse.next()

  // Storefront root is the one page a subdomain legitimately serves.
  if (pathname === '/') return NextResponse.next()

  if (HOST_AGNOSTIC.some((pattern) => pattern.test(pathname))) {
    return NextResponse.next()
  }

  return NextResponse.redirect(`${SITE_URL}${pathname}${search}`, 308)
}

export const config = {
  // Skip Next internals, the Sentry tunnel, and anything with a file extension
  // (favicon, images, fonts, robots.txt, sitemap.xml) so static assets are never
  // routed through a redirect.
  matcher: ['/((?!_next/|monitoring|.*\\.[\\w]+$).*)'],
}
