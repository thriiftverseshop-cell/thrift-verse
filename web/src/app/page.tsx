import MarketplaceHome from '@/_components/marketplace/MarketplaceHome';
import { getSeoCatalogue } from '@/actions/catalogue';
import { buildPageMetadata } from '@/lib/seo/metadata';
import {
  SITE_LOCALE,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
} from '@/lib/seo/site';
import { Metadata } from 'next';

/**
 * The marketplace. This is the site's highest-traffic page, and it is static.
 *
 * It used to serve storefronts too, dispatching on the Host header. Reading
 * headers() opts a route out of static rendering, so this page was
 * server-rendered on every request to www AND to every storefront subdomain,
 * and the `revalidate` below was dead code. Vercel's breakdown put that one
 * route at roughly 85% of the project's Fluid Active CPU - 972 invocations,
 * two minutes of CPU, a permanent cache MISS while every other route was a HIT.
 *
 * Host dispatch now happens in proxy.ts, which runs ahead of the cache:
 * `<store>.thriftverse.shop/` is rewritten to /store/<username>.
 *
 * Keep this route free of `headers()`, `cookies()` and `searchParams` - each
 * one silently makes it dynamic again. The `?q=` search is read client-side by
 * ExploreContent via useSearchParams, so nothing here needs it.
 *
 * @see /src/lib/constants/cache.ts
 * @see /src/app/store/[username]/page.tsx
 */
export const revalidate = 86400;

// The root layout's title template applies to CHILD segments only, not to the
// page in the same segment as the layout - so this one page carries the brand
// suffix itself. Kept under ~62 characters so Google does not truncate it.
const MAIN_TITLE = 'Online Thrift Store Nepal | Preloved Clothes | Thriftverse';
const MAIN_DESCRIPTION =
  'Nepal’s online thrift store and marketplace. Buy preloved clothes, secondhand shoes, bags and vintage fashion from independent thrift sellers in Kathmandu, Pokhara, Butwal and across Nepal. eSewa checkout, NCM delivery nationwide.';

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...buildPageMetadata({
      title: MAIN_TITLE,
      description: MAIN_DESCRIPTION,
      path: '/',
    }),
    // buildPageMetadata would append the brand a second time: unlike child
    // segments, this page is not covered by the layout's title template, so
    // MAIN_TITLE already carries it.
    openGraph: {
      title: MAIN_TITLE,
      description: MAIN_DESCRIPTION,
      url: SITE_URL,
      siteName: SITE_NAME,
      type: 'website',
      locale: SITE_LOCALE,
      images: [
        {
          url: SITE_OG_IMAGE,
          width: 1200,
          height: 630,
          alt: 'Thriftverse - online thrift store in Nepal',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: MAIN_TITLE,
      description: MAIN_DESCRIPTION,
      images: [SITE_OG_IMAGE],
    },
  };
}

export default async function Home() {
  const catalogue = await getSeoCatalogue();
  return <MarketplaceHome catalogue={catalogue} />;
}
