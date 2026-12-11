import Clarity from "@/_components/analytics/Clarity";
import MetaPixel from "@/_components/analytics/MetaPixel";
import TrackLinkClicks from "@/_components/analytics/TrackLinkClicks";
import ProgressBar from "@/_components/common/ProgressBar";
import JsonLd from "@/_components/seo/JsonLd";
import { buildOrganizationSchema, buildWebsiteSchema } from "@/lib/seo/schemas";
import { ADSENSE_CLIENT_ID, ADSENSE_SCRIPT_URL } from "@/lib/constants/adsense";
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_LANG,
  SITE_LOCALE,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
} from "@/lib/seo/site";
import { CartProvider } from "@/contexts/CartContext";
import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { GoogleAnalytics, GoogleTagManager } from "@next/third-parties/google";
import { Suspense } from "react";
import { Toaster } from 'react-hot-toast';
import "./globals.css";

// Same pairing as the admin dashboard: Plus Jakarta Sans for body text,
// Bricolage Grotesque for headings (the font-heading utility).
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // A template means every page that sets only a `title` still ships the brand
  // in its SERP entry. Pages that build a full title (home, product, city,
  // category) opt out by supplying `title.absolute` or their own complete
  // string via generateMetadata.
  title: {
    default: "Thrift Store Nepal | Buy & Sell Preloved Clothes | Thriftverse",
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [...SITE_KEYWORDS],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  formatDetection: { telephone: false, address: false, email: false },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/images/fav-icon.png", type: "image/png" },
    ],
    apple: "/images/fav-icon.png",
  },
  // Fill in once the property is verified in Search Console - without it the
  // site cannot submit its sitemap or see which queries it appears for.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  other: {
    "google-adsense-account": ADSENSE_CLIENT_ID,
  },
  // index/follow is the default, so it is not stated: stating it made every
  // 404 page ship "index, follow" next to the not-found "noindex".
  robots: {
    googleBot: {
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "Thrift Store Nepal | Buy & Sell Preloved Clothes | Thriftverse",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    type: "website",
    images: [
      {
        url: SITE_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Thriftverse - Reuse. Resell. Renew."
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Thrift Store Nepal | Buy & Sell Preloved Clothes | Thriftverse",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: SITE_OG_IMAGE,
        alt: "Thriftverse - Reuse. Resell. Renew."
      }
    ]
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={SITE_LANG}>
      <head>
        <meta
          name="facebook-domain-verification"
          content="jm2ssvu1w8435if5ul0ibxugfv3i3p"
        />
        <JsonLd data={[buildOrganizationSchema(), buildWebsiteSchema()]} />
        {/* Plain tag in <head> (not next/script) so AdSense's crawler finds it
            in the server-rendered HTML, exactly as Google's snippet specifies. */}
        <script async src={ADSENSE_SCRIPT_URL} crossOrigin="anonymous" />
      </head>
      <body
        className={`${jakarta.variable} ${bricolage.variable} antialiased`}
      >
        {/* GTM loads its own script with the correct dataLayer bootstrap. */}
        <GoogleTagManager gtmId="GTM-KDTXQ79N" />
        <Suspense fallback={null}>
          <ProgressBar />
        </Suspense>
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
        <Clarity />
        <TrackLinkClicks />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#332522',
              color: '#fff',
              borderRadius: '1rem',
            },
            success: {
              iconTheme: {
                primary: '#C98F4E',
                secondary: '#fff',
              },
            },
            error: {
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
        <CartProvider>
          {children}
        </CartProvider>
        {/* Was rendered as a sibling of </body>, which is invalid HTML - the
            browser relocates it and the tag can be missed by crawlers and
            auditing tools. */}
        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
      </body>
    </html>
  );
}
