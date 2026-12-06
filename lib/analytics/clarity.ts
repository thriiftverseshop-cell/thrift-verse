import { NativeModules } from "react-native";

/**
 * Microsoft Clarity (heatmaps + session recordings) for the app.
 *
 * The only file that touches the SDK. Expo Go doesn't ship the native module,
 * and merely importing the package there crashes on launch, so it's required
 * only when the native side exists (dev builds, EAS builds). Everywhere else
 * every function here is a silent no-op, so callers never need to check.
 */

type ClarityModule = typeof import("@microsoft/react-native-clarity");

const Clarity: ClarityModule | null = NativeModules.Clarity
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("@microsoft/react-native-clarity")
  : null;

const PROJECT_ID = "z3qvtqhxf4";

// Clarity keeps the user id and tags per session, and a new session starts on
// its own after the app sits in the background. The latest values live here
// so they can be re-applied to every session, not only the first.
let userId: string | null = null;
const tags = new Map<string, string>();

// Analytics must never break the app: the SDK's promises can reject when the
// native side is mid-restart, so every call swallows its own failure.
function quiet(promise: Promise<unknown>) {
  promise.catch(() => {});
}

function applySessionLabels() {
  if (!Clarity) return;
  if (userId) quiet(Clarity.setCustomUserId(userId));
  tags.forEach((value, key) => quiet(Clarity.setCustomTag(key, value)));
}

export function initClarity() {
  if (!Clarity) return;
  Clarity.initialize(PROJECT_ID, {
    // Verbose logs in development show in Xcode / logcat.
    logLevel: __DEV__ ? Clarity.LogLevel.Verbose : Clarity.LogLevel.None,
  });
  Clarity.setOnSessionStartedCallback(applySessionLabels);
  if (__DEV__) {
    quiet(
      Clarity.getCurrentSessionUrl().then((url) =>
        console.log("Clarity session:", url),
      ),
    );
  }
}

/**
 * Ties the session to a Supabase user id (a uuid, never an email or phone).
 * Logging out starts a fresh session so the next person on the same phone is
 * not recorded under the previous account.
 */
export function setClarityUser(id: string | null) {
  if (!Clarity || id === userId) return;
  const loggedOut = userId !== null && id === null;
  userId = id;
  if (id) {
    quiet(Clarity.setCustomUserId(id));
  } else if (loggedOut) {
    Clarity.startNewSession(applySessionLabels);
  }
}

/**
 * Session labels used to filter recordings on the dashboard. A null or empty
 * value drops the label from later sessions; Clarity can't remove a tag from
 * the session it was already sent to.
 */
export function setClarityTags(next: Record<string, string | null | undefined>) {
  if (!Clarity) return;
  for (const [key, value] of Object.entries(next)) {
    if (!value) {
      tags.delete(key);
      continue;
    }
    if (tags.get(key) === value) continue;
    tags.set(key, value);
    quiet(Clarity.setCustomTag(key, value));
  }
}

/**
 * A label for this session only (e.g. payment_method=esewa when an event
 * fires). Unlike setClarityTags it is not carried into later sessions, where
 * it would no longer be true.
 */
export function setClaritySessionTag(key: string, value: string) {
  if (!Clarity || !value) return;
  quiet(Clarity.setCustomTag(key, value));
}

/** Names the current screen; Clarity starts a new page on every change. */
export function setClarityScreen(name: string) {
  if (!Clarity) return;
  quiet(Clarity.setCurrentScreenName(name));
}

/** A named moment in the session (e.g. "order_placed"), filterable on the dashboard. */
export function trackClarityEvent(name: string) {
  if (!Clarity) return;
  quiet(Clarity.sendCustomEvent(name));
}
