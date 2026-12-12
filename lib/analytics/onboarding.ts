import AsyncStorage from "@react-native-async-storage/async-storage";
import { secondsSince } from "./params";

/**
 * When an onboarding flow started, so its "completed" event can say how long
 * it took. Saved on the device because a signup can span an app restart
 * (checking email for the code).
 *
 * - "signup": the account signup (onboarding_started → onboarding_completed);
 * - "seller": a closet's seller setup or a new store (seller_onboarding_*).
 */
export type OnboardingFlow = "signup" | "seller";

const key = (flow: OnboardingFlow) => `@thriftverse/analytics/onboarding/${flow}`;

// A start older than this was abandoned; coming back is a fresh start.
const STALE_MS = 30 * 24 * 60 * 60 * 1000;

/** Remembers the start, keeping a recent earlier one: resuming isn't a new start. */
export async function markOnboardingStarted(flow: OnboardingFlow, now = Date.now()) {
  try {
    const raw = await AsyncStorage.getItem(key(flow));
    if (raw !== null && now - Number(raw) < STALE_MS) return;
    await AsyncStorage.setItem(key(flow), String(now));
  } catch {
    // Duration is best-effort.
  }
}

/** Seconds since the flow started (undefined if unknown), and forgets it. */
export async function finishOnboarding(flow: OnboardingFlow, now = Date.now()): Promise<number | undefined> {
  try {
    const raw = await AsyncStorage.getItem(key(flow));
    await AsyncStorage.removeItem(key(flow));
    return secondsSince(raw === null ? null : Number(raw), now);
  } catch {
    return undefined;
  }
}
