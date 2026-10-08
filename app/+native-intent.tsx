/**
 * Rewrites links the OS opens the app with (expo-router native intent).
 *
 * eSewa returns to `payment/callback`. On a cold start — Android closed the
 * app while the buyer was in eSewa — opening straight onto that screen raced
 * start-up in app/index.tsx, which then replaced it with Home, and the payment
 * was never confirmed. Start normally instead: index resumes the saved
 * top-up (restorePendingEsewaIntent) and opens the confirm screen itself.
 * While the app is running, the link is left alone.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (initial && path.includes("payment/callback")) return "/";
  return path;
}
