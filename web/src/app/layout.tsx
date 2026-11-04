import MetaPixel from "@/_components/analytics/MetaPixel";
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
import { Nunito_Sans } from "next/font/google";
import localFont from "next/font/local";
import { GoogleAnalytics, GoogleTagManager } from "@next/third-parties/google";
import Script from "next/script";
import { Suspense } from "react";
import { Toaster } from 'react-hot-toast';
import "./globals.css";

const nunitoSans = Nunito_Sans({
  variable: "--font-nunito-sans",
  subsets: ["latin"],
  display: "swap",
});

const folito = localFont({
  src: [
    {
      path: "../../public/font/Folito-Light.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../public/font/Folito-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/font/Folito-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/font/Folito-Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/font/Folito-Black.woff2",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-folito",
  // Without swap the heading font blocks paint until it downloads - every h1 on
  // the site is Folito, so this was a direct LCP cost.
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
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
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
        <JsonLd data={[buildOrganizationSchema(), buildWebsiteSchema()]} />
      </head>
      <body
        className={`${nunitoSans.variable} ${folito.variable} antialiased`}
      >
        {/* GTM loads its own script with the correct dataLayer bootstrap. */}
        <GoogleTagManager gtmId="GTM-KDTXQ79N" />
        <Suspense fallback={null}>
          <ProgressBar />
        </Suspense>
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#3B2F2F',
              color: '#fff',
              borderRadius: '1rem',
            },
            success: {
              iconTheme: {
                primary: '#D4A373',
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
        <Script
          id="adsbygoogle-init"
          src={ADSENSE_SCRIPT_URL}
          strategy="afterInteractive"
          crossOrigin="anonymous"
          async
        />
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
