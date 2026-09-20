const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const {
  getSentryExpoConfig
} = require("@sentry/react-native/metro");

/**
 * Sentry's Metro config exists to emit the debug IDs that let Sentry match a
 * production stack trace back to its source map. It also adds LogBox frame
 * collapsing and a source-context dev middleware — both of which only pay off
 * if Sentry is actually running, and app/_layout.tsx does not initialise it in
 * development.
 *
 * Fail safe on purpose: only an explicit "development" opts out, so an unset or
 * unexpected NODE_ENV still gets Sentry's config and a production build can
 * never silently ship unmatchable source maps. `expo start` sets "development";
 * `expo export` (what EAS Build runs) forces "production" regardless of the
 * caller, so release builds always take the Sentry branch.
 */
const isDevServer = process.env.NODE_ENV === "development";

const config = isDevServer
  ? getDefaultConfig(__dirname)
  : getSentryExpoConfig(__dirname);

module.exports = withNativeWind(config, { input: "./global.css" });
