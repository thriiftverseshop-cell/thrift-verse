import LandingPage from '@/_components/landing/LandingPage';
import {
  SITE_KEYWORDS,
  SITE_LOCALE,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
} from '@/lib/seo/site';
import { Metadata } from 'next';

// No `revalidate`: this is the marketing landing page and fetches nothing, so
// its markup only ever changes on deploy. It previously carried a 60s window,
// which rewrote the cache entry every minute to reproduce identical HTML.

export const metadata: Metadata = {
  // The brand suffix comes from the root layout's title template - repeating it
  // here would render "... | Thriftverse | Thriftverse".
  // This page targets seller intent, so the title leads with the action rather
  // than the brand name.
  // 37 chars + " | Thriftverse": the old 63-char title ran to 77 and was cut off.
  title: 'Sell Preloved Clothes Online in Nepal',
  description:
    'Open a free online thrift store in Nepal. List preloved clothes, get your own storefront address, take eSewa payments, and ship with NCM. No listing fee, no monthly fee.',
  keywords: [
    ...SITE_KEYWORDS,
    // Seller-side intent for the landing page
    'start a thrift store',
    'sell preloved clothes',
    'sell secondhand nepal',
    'thrift marketplace nepal',
    'open online store nepal',
  ],
  alternates: {
    canonical: `${SITE_URL}/home`,
  },
  openGraph: {
    title: 'Sell Preloved Clothes Online in Nepal | Thriftverse',
    description:
      'Create your own thrift store and give every item a second life.',
    url: `${SITE_URL}/home`,
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    images: [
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
    title: 'Sell Preloved Clothes Online in Nepal | Thriftverse',
    description:
      'Create your own thrift store and give every item a second life.',
    images: [SITE_OG_IMAGE],
  },
};

export default function HomePage() {
  return <LandingPage />;
}
