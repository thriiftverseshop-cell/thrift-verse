// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

// In-app browsers (Instagram, Facebook, TikTok, etc.) run in memory-constrained
// WebViews. Session Replay continuously serializes the DOM and is memory-heavy,
// which can OOM-crash the tab on low-end Android devices. Detect these and skip
// Replay for them; regular browsers still get it.
const isInAppBrowser =
  typeof navigator !== "undefined" &&
  /FBAN|FBAV|Instagram|Line|Twitter|TikTok|Snapchat|Pinterest|MicroMessenger|GSA/i.test(
    navigator.userAgent
  );

const isProduction = process.env.NODE_ENV === "production";

Sentry.init({
  dsn: "https://aeacf50156d40a3e8b8905cb49da1707@o4510834233114624.ingest.us.sentry.io/4510942266064896",

  // Add optional integrations for additional features.
  // Skip Session Replay in memory-constrained in-app browsers (see above).
  integrations: isInAppBrowser ? [] : [Sentry.replayIntegration()],

  // Ignore noise from browser extensions / injected content scripts that we
  // don't control. e.g. iOS browsers (Brave, Firefox, etc. all run on WebKit)
  // inject `window.__firefox__` for Reader View, which throws before it's ready,
  // and in-app browsers (Instagram, etc.) inject WKWebView bridge scripts that
  // reference `window.webkit.messageHandlers` outside a native host context.
  ignoreErrors: [
    "window.__firefox__",
    /window\.__firefox__\.reader/,
    "window.webkit.messageHandlers",
    /window\.webkit\.messageHandlers/,
    "setupIosCallbackHandler",
    // Other common extension/injected-script noise
    "top.GLOBALS",
    "originalCreateNotification",
    "canvas.contentDocument",
    "MyApp_RemoveAllHighlights",
    /^ResizeObserver loop/,
  ],

  // Sample all traces in dev for full visibility, but only 10% in production
  // to keep client overhead (and quota) down.
  tracesSampleRate: isProduction ? 0.1 : 1,
  // Enable logs to be sent to Sentry
  enableLogs: true,

  // Define how likely Replay events are sampled.
  // Record all sessions in dev; none in production. Replay uploads a chunk every
  // few seconds for the life of a session, and with `tunnelRoute: '/monitoring'`
  // each upload is a CDN request and a function invocation on this project's
  // quota. Sampling 10% of sessions was a large share of CDN Requests on the
  // Hobby plan. Error replays (below) are unaffected. Raise this again on a plan
  // with headroom. Also gated off entirely for in-app browsers above.
  replaysSessionSampleRate: isProduction ? 0 : 1.0,

  // Define how likely Replay events are sampled when an error occurs.
  replaysOnErrorSampleRate: 1.0,

  // Enable sending user PII (Personally Identifiable Information)
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#sendDefaultPii
  sendDefaultPii: true,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
