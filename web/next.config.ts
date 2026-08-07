import { withSentryConfig } from '@sentry/nextjs';
import type { NextConfig } from 'next';
import * as path from 'path';

const nextConfig: NextConfig = {
  images: {
    // Optimization is ON, which is a billed resource on Vercel. The high
    // minimumCacheTTL is safe because a thrift photo never changes once
    // uploaded - the item is either sold or it is not.
    //
    // WARNING: the wildcard remotePatterns make /_next/image an open proxy -
    // any remote URL can be fetched and optimized on this account's bill.
    // Production only serves images from the CloudFront bucket and Google
    // avatars, so narrowing these to those two hosts closes that off at no
    // cost in coverage.
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
  },

  poweredByHeader: false,

  async redirects() {
    return [
      // The marketplace moved from /explore to the root. /explore is the URL
      // Google currently has indexed, so this is a permanent redirect: it
      // consolidates that page's accumulated signals onto '/' rather than
      // leaving two competing listing URLs.
      {
        source: '/explore',
        destination: '/',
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
