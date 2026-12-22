import { withSentryConfig } from '@sentry/nextjs';
import type { NextConfig } from 'next';
import * as path from 'path';

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Also inert now, and that closes a hole: these wildcards used to make
    // /_next/image an open proxy that would fetch and optimize any remote URL
    // on this account's bill. Narrow them to the CloudFront distribution and
    // Google avatars before ever turning optimization back on.
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
  },

  poweredByHeader: false,

  // Files in /public are served with `max-age=0, must-revalidate`, so every
  // page view re-checked the logo and icons with the CDN and each check counted
  // as a CDN request. These files are not content-hashed, so they cannot be
  // `immutable`; a day plus a week of stale-while-revalidate keeps repeat views
  // off the network while a replaced file still shows up within a day.
  async headers() {
    const assetCache = {
      key: 'Cache-Control',
      value: 'public, max-age=86400, stale-while-revalidate=604800',
    };
    return [
      { source: '/images/:path*', headers: [assetCache] },
      { source: '/font/:path*', headers: [assetCache] },
    ];
  },

  async redirects() {
    return [
      // The marketplace feed lived at /explore, then at '/', and now at /shop
      // ('/' is the homepage). /explore follows the feed so Google consolidates
      // its signals there. Browsers that cached the old /explore -> '/' hop
      // still land on the homepage, which links straight to /shop.
      {
        source: '/explore',
        destination: '/shop',
        permanent: true,
      },
    ];
  },

  outputFileTracingRoot: path.join(__dirname, '../'),
};

export default withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: 'thriiftverse',

  project: 'thriftverse-web-production',

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // Only upload source maps in production builds
  sourcemaps: {
    disable:
      process.env.NODE_ENV !== 'production' || !process.env.SENTRY_AUTH_TOKEN,
  },

  // Skip release creation when the auth token is missing so a missing/rotated
  // token never blocks the deploy. When the token IS present, releases are
  // created as normal.
  release: {
    create: !!process.env.SENTRY_AUTH_TOKEN,
    finalize: !!process.env.SENTRY_AUTH_TOKEN,
  },

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  tunnelRoute: '/monitoring',

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
});
