import TrackOnView from '@/_components/analytics/TrackOnView';
import StoreSite from '@/_components/store/StoreSite';
import JsonLd from '@/_components/seo/JsonLd';
import StoreNotFound from '@/_components/store/StoreNotFound';
import { getProductsByStoreId, getProfileByStoreUsername } from '@/actions';
import { ClarityEvents } from '@/lib/analytics/clarity';
import { buildStoreSchema } from '@/lib/seo/schemas';
import { SITE_NAME, SITE_OG_IMAGE } from '@/lib/seo/site';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import { formatMemberSince } from '@/utils/storeHelpers';
import { Metadata } from 'next';

/**
 * A seller's storefront.
 *
 * Readers never see this path. `<store>.thriftverse.shop/` is rewritten here by
 * proxy.ts, and the canonical below points back at the subdomain, so the
 * subdomain remains the only indexable address for a store.
 *
 * Why it is a route of its own rather than living on `/`:
 *
 * The root route used to serve both the marketplace and every storefront,
 * dispatching on the Host header. Reading headers() opts a route out of static
 * rendering entirely, so `/` was server-rendered on every request - for www and
 * for all ~110 storefronts alike - and its `revalidate` export was dead code.
 * In Vercel's own breakdown that single route accounted for roughly 85% of the
 * project's Fluid Active CPU: 972 invocations, two minutes of CPU, a permanent
 * cache MISS. Host dispatch belongs in the proxy, which runs before the cache;
 * a page that only needs its username from the path can be cached like any
 * other.
 *
 * NOTE: this route must stay free of `headers()`/`cookies()` for the same
 * reason /product/[id] must. Everything it needs is in the path.
 */
export const revalidate = 86400;

/**
 * Registers the route as static-with-fallback: nothing is prerendered at build
 * time, and each store is rendered once on first request then served from
 * cache. Listing stores here instead would put a build-time query and a cache
 * write in front of every deploy for stores that may never be visited.
 *
 * `dynamicParams` defaults to true, so unlisted usernames - i.e. all of them -
 * render on demand rather than 404ing.
 *
 * @see /src/lib/revalidate.ts - revalidateStorefront() pushes a store's page
 * when its stock changes, so the window above is a backstop, not the mechanism.
 */
export async function generateStaticParams() {
  return [];
}

interface StorePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: StorePageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByStoreUsername({ storeUsername: username });

  if (!profile) {
    return {
      title: 'Store Not Found',
      description: 'This store does not exist.',
      robots: { index: false, follow: true },
    };
  }

  const storeUrl = getStorefrontUrl(profile.store_username);
  const title = `${profile.name} - Thrift Store & Preloved Finds`;
  const description =
    profile.bio ||
    `Shop ${profile.name}'s curated thrift finds and preloved fashion on Thriftverse - independent seller, secure checkout, tracked shipping.`;

  return {
    // `absolute` because this route is a CHILD of the root layout, where the
    // storefront used to live in the same segment as it. A child inherits the
    // layout's `%s | Thriftverse` template, so without this every storefront
    // title would silently gain a brand suffix it never had. Kept identical to
    // what the subdomain served before the rewrite.
    title: { absolute: title },
    description,
    alternates: {
      // The subdomain, never /store/<username>. This is what keeps the rewrite
      // invisible to search engines.
      canonical: storeUrl,
    },
    openGraph: {
      title,
      description,
      url: storeUrl,
      siteName: SITE_NAME,
      images: profile.profile_image
        ? [
            {
              url: profile.profile_image,
              width: 800,
              height: 800,
              alt: profile.name,
            },
          ]
        : [
            {
              url: SITE_OG_IMAGE,
              width: 1200,
              height: 630,
              alt: `${profile.name} on Thriftverse`,
            },
          ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: profile.profile_image ? [profile.profile_image] : [SITE_OG_IMAGE],
    },
  };
}

export default async function StorePage({ params }: StorePageProps) {
  const { username } = await params;

  const profile = await getProfileByStoreUsername({ storeUsername: username });

  if (!profile) {
    return <StoreNotFound username={username || 'unknown'} />;
  }

  const { data: products, count } = await getProductsByStoreId(profile.id, {
    status: 'available',
  });

  // Only what the page draws goes to the browser: seller_data is an onboarding
  // blob, of which just the district is meant for shoppers.
  const district = (profile.seller_data as { district?: unknown } | null)?.district;

  return (
    <>
      <JsonLd data={buildStoreSchema(profile)} />
      <TrackOnView key={profile.id} event={ClarityEvents.STORE_VIEWED} />
      <StoreSite
        store={{
          id: profile.id,
          name: profile.name,
          username: profile.store_username,
          avatar: profile.profile_image?.startsWith('http') ? profile.profile_image : null,
          bio: profile.bio,
          isVerified: profile.is_verified === true,
          isFounder: profile.is_founder === true,
          location: typeof district === 'string' && district ? district : profile.address,
          since: formatMemberSince(profile.created_at),
          currency: profile.currency || 'NPR',
        }}
        products={products}
        itemCount={count ?? products.length}
      />
    </>
  );
}
