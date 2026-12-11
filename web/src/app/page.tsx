import HomePage from '@/_components/home/HomePage';
import { getSeoCatalogue } from '@/actions/catalogue';
import { getCategories } from '@/actions/categories';
import { getLatestBlogs } from '@/lib/blogs-data';
import { PRODUCT_CATEGORIES } from '@/lib/constants/categories';
import { buildPageMetadata } from '@/lib/seo/metadata';
import {
  SITE_LOCALE,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
} from '@/lib/seo/site';
import { Metadata } from 'next';

/**
 * The homepage: hero, categories, budgets, product rails, cities, videos,
 * stores and FAQ. The marketplace feed it links into lives at /shop.
 *
 * This is the site's highest-traffic page, and it is static. It used to serve
 * storefronts too, dispatching on the Host header; reading headers() opts a
 * route out of static rendering, and Vercel put that one route at roughly 85%
 * of the project's Fluid Active CPU. Host dispatch now happens in proxy.ts,
 * which runs ahead of the cache: `<store>.thriftverse.shop/` is rewritten to
 * /store/<username>. proxy.ts also forwards old `/?q=` and `/?category=`
 * links to /shop.
 *
 * Keep this route free of `headers()`, `cookies()` and `searchParams` - each
 * one silently makes it dynamic again.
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
  'Nepal’s online thrift store. Buy preloved clothes, secondhand shoes, bags and vintage from thrift sellers in Kathmandu, Pokhara, Butwal and all of Nepal.';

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
  const [catalogue, categories, guides] = await Promise.all([
    getSeoCatalogue(),
    getCategories(),
    // "Learn to thrift". If the journal can't be read, the home page still
    // renders, just without that section.
    getLatestBlogs('Buyer Guide', 4).catch(() => []),
  ]);
  const categoryNames = categories.length
    ? categories.map((category) => category.name)
    : PRODUCT_CATEGORIES;
  return <HomePage catalogue={catalogue} categories={categoryNames} guides={guides} />;
}
