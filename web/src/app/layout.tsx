import MetaPixel from "@/_components/analytics/MetaPixel";
import ProgressBar from "@/_components/common/ProgressBar";
import JsonLd from "@/_components/seo/JsonLd";
import { buildOrganizationSchema, buildWebsiteSchema } from "@/lib/seo/schemas";
import { ADSENSE_CLIENT_ID, ADSENSE_SCRIPT_URL } from "@/lib/constants/adsense";
import { SITE_KEYWORDS } from "@/lib/seo/site";
import { CartProvider } from "@/contexts/CartContext";
import type { Metadata } from "next";
import { Nunito_Sans } from "next/font/google";
import localFont from "next/font/local";
import { GoogleAnalytics } from "@next/third-parties/google";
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
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.thriftverse.shop"),
  title: "Thriftverse - Your Finds. Your Store. Your Story.",
  description: "Create your own thrift store and give every item a second life. Thriftverse is the home of independent thrift sellers, preloved fashion, and sustainable shopping.",
  applicationName: "Thriftverse",
  keywords: [...SITE_KEYWORDS],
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
    title: "Thriftverse - Your Finds. Your Store. Your Story.",
    description: "Create your own thrift store and give every item a second life. Independent thrift sellers, preloved fashion, sustainable shopping.",
    url: "https://www.thriftverse.shop",
    siteName: "Thriftverse",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "https://www.thriftverse.shop/images/cover-image.png",
        width: 1200,
        height: 630,
        alt: "Thriftverse - Reuse. Resell. Renew."
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Thriftverse - Your Finds. Your Store. Your Story.",
    description: "Create your own thrift store and give every item a second life.",
    images: [
      {
        url: "https://www.thriftverse.shop/images/cover-image.png",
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
    <html lang="en">
      <head>
        <JsonLd data={[buildOrganizationSchema(), buildWebsiteSchema()]} />
      </head>
      <body
        className={`${nunitoSans.variable} ${folito.variable} antialiased`}
      >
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
      </body>
      {process.env.NEXT_PUBLIC_GA_ID && (
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
      )}
    </html>
  );
}
