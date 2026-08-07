import { SITE_URL } from '@/lib/seo/site';

/** Bare apex of the production site, derived from the one canonical URL. */
export const ROOT_DOMAIN = new URL(SITE_URL).hostname.replace(/^www\./, '');

const VERCEL_PREVIEW_BASE = 'dev-thriftverse.vercel.app';

/**
 * Extract the store subdomain from a hostname.
 *
 * Returns '' for the main site - the apex, `www`, localhost, and any bare
 * deployment URL all collapse to the same "this is the marketplace" answer, so
 * callers only ever need `subdomain === ''` to mean main domain.
 *
 * The previous implementation split on '.thriftverse.shop', which meant a
 * request to the bare apex produced the subdomain 'thriftverse.shop' and was
 * then looked up as a store username - the apex rendered "store not found" with
 * a 200. It was masked in production only because the apex 308s to www at the
 * platform level.
 */
export function getSubDomain(hostname: string): string {
  const host = (hostname || '').toLowerCase().split(':')[0].trim();
  if (!host) return '';

  const stripBase = (base: string): string | null => {
    if (host === base) return '';
    if (host.endsWith(`.${base}`)) return host.slice(0, -(base.length + 1));
    return null;
  };

  // Local development: <store>.localhost:3000
  if (host === 'localhost' || host.endsWith('.localhost')) {
    const sub = stripBase('localhost') ?? '';
    return sub === 'www' ? '' : sub;
  }

  // Vercel preview/staging: <store>.dev-thriftverse.vercel.app. Any other
  // *.vercel.app host is a per-deployment URL with no wildcard DNS, so it can
  // only ever be the main site.
  if (host.endsWith('.vercel.app')) {
    const sub = stripBase(VERCEL_PREVIEW_BASE);
    if (sub === null) return '';
    return sub === 'www' ? '' : sub;
  }

  const sub = stripBase(ROOT_DOMAIN);
  if (sub === null) return '';
  return sub === 'www' ? '' : sub;
}

/**
 * Generates a storefront URL from a store username based on the environment.
 *
 * Production is the fallback rather than a case that has to be selected into:
 * `NEXT_PUBLIC_VERCEL_ENV` is injected by Vercel and is absent from every .env
 * file, so the old ordering meant any build without it - including a local
 * `next build` - emitted *.thriftverse.vercel.app URLs straight into the
 * sitemap and the Store JSON-LD.
 */
export function getStorefrontUrl(storeUsername: string): string {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV;

  if (isDevelopment) {
    const domainName = process.env.NEXT_PUBLIC_DOMAINNAME || 'localhost';
    return `http://${storeUsername}.${domainName}:3000`;
  }

  if (vercelEnv === 'preview' || vercelEnv === 'development') {
    return `https://${storeUsername}.${VERCEL_PREVIEW_BASE}`;
  }

  return `https://${storeUsername}.${ROOT_DOMAIN}`;
}

/**
 * Gets the base domain for the current environment
 * @returns The base domain (e.g., 'localhost:3000', 'thriftverse.shop')
 */
export function getBaseDomain(): string {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV;

  if (isDevelopment) {
    const domainName = process.env.NEXT_PUBLIC_DOMAINNAME || 'localhost';
    return `${domainName}:3000`;
  }

  if (vercelEnv === 'preview' || vercelEnv === 'development') {
    return VERCEL_PREVIEW_BASE;
  }

  return ROOT_DOMAIN;
}
