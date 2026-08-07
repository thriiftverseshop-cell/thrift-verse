import MarketplaceHome from '@/_components/marketplace/MarketplaceHome';
import JsonLd from '@/_components/seo/JsonLd';
import SectionDivider from '@/_components/store/SectionDivider';
import StoreFooterExplore from '@/_components/store/StoreFooterExplore';
import StoreHero from '@/_components/store/StoreHero';
import StoreProductsBrowser from '@/_components/store/StoreProductsBrowser';
import StoreTrustStrip from '@/_components/store/StoreTrustStrip';
import UserNotFound from '@/_components/UserNotFound';
import { getProductsByStoreId, getProfileByStoreUsername } from '@/actions';
import { getSeoCatalogue } from '@/actions/catalogue';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { buildStoreSchema } from '@/lib/seo/schemas';
import {
  SITE_LOCALE,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
} from '@/lib/seo/site';
import { getStorefrontUrl, getSubDomain } from '@/utils/domainHelpers';
import { Metadata } from 'next';
import { headers } from 'next/headers';

/**
 * This route serves two completely different pages depending on the Host
 * header: the marketplace on the main domain, and a seller's storefront on
 * <store>.thriftverse.shop. Reading headers() forces dynamic rendering, so the
 * catalogue fetch is cached separately (see getSeoCatalogue) rather than relying
 * on route-level ISR.
 *
 * @see /src/lib/constants/cache.ts for documentation
 * @see /src/proxy.ts for how non-root paths on a subdomain collapse to www
 */
export const revalidate = 60;

// The root layout's title template applies to CHILD segments only, not to the
// page in the same segment as the layout - so this one page carries the brand
// suffix itself. Kept under ~62 characters so Google does not truncate it.
const MAIN_TITLE = 'Thriftverse | Buy & Sell Preloved Items';
const MAIN_DESCRIPTION =
  'Nepal’s online thrift marketplace. Buy preloved clothes, shoes, bags and vintage fashion from independent thrift sellers in Kathmandu, Pokhara, Butwal and across Nepal. eSewa checkout, NCM delivery nationwide.';

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const subdomain = getSubDomain(headersList.get('host') || '');

  if (subdomain === '') {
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

  const profile = await getProfileByStoreUsername({ storeUsername: subdomain });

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
    title,
    description,
    alternates: {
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
              alt: 'Thriftverse',
            },
          ],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: profile.profile_image ? [profile.profile_image] : [SITE_OG_IMAGE],
    },
  };
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const headersList = await headers();
  const subdomain = getSubDomain(headersList.get('host') || '');

  // Main domain: render the marketplace here rather than redirecting. The old
  // redirect('/explore') was emitted as a meta-refresh on a 200 response, so
  // the homepage was an empty document in Google's index.
  if (subdomain === '') {
    const [catalogue, params] = await Promise.all([
      getSeoCatalogue(),
      searchParams,
    ]);
    return <MarketplaceHome catalogue={catalogue} initialSearch={params.q} />;
  }

  // Step 1: Get profile by store_username (subdomain)
  const profile = await getProfileByStoreUsername({ storeUsername: subdomain });

  if (!profile) {
    return <UserNotFound instagramHandle={subdomain || 'unknown'} />;
  }

  // Step 2: Fetch products for this store
  const { data: products, count } = await getProductsByStoreId(profile.id, {
    status: 'available',
  });

  // Profile found - Display profile
  return (
    <div className="bg-background min-h-screen">
      <JsonLd data={buildStoreSchema(profile)} />
      <StoreHero profile={profile} productCount={count ?? 0} />
      <SectionDivider />
      <StoreProductsBrowser products={products} currency={profile.currency} />
      <SectionDivider />
      <StoreTrustStrip />
      <SectionDivider spacing="sm" />
      <StoreFooterExplore />
    </div>
  );
}
