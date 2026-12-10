import { usePostHog } from 'posthog-react-native';

// Central registry of all PostHog feature flag keys.
// Add new flags here before creating them in the PostHog dashboard.
export const FeatureFlags = {
  FOUNDER_CIRCLE: 'founder-circle',
  REFERRAL_CODE: 'referral-code',
  // Reels (Flow 04). OFF keeps the "coming soon" placeholders, so the feature
  // can ship dark and be switched on once 044_reels.sql is applied.
  REELS: 'reels',
  // Make an offer / counter offer. OFF hides every offer surface (product page
  // button, seller toggle, inbox), so the app can ship before 067 + 068 are
  // applied. Checkout still honours an accepted offer either way.
  MAKE_OFFER: 'make-offer',
  // Influencer program (migration 080). OFF hides applying (Settings rows, the
  // Founder Circle button, /settings/influencer), the Buyer/Seller view switch
  // and the "· Influencer" label, and approved influencers get their account
  // type's normal layout. Read it through useIsInfluencer / useInfluencerEnabled.
  INFLUENCER: 'influencer',
} as const;

export type FeatureFlagKey = (typeof FeatureFlags)[keyof typeof FeatureFlags];

/**
 * Kill switch — flags listed here are OFF in this build no matter what PostHog
 * or .env say. Referral codes are shelved for now: every referral surface
 * (signup step 6, settings rows, the open-store link, the screen itself) reads
 * REFERRAL_CODE, so this one line hides the feature. Remove it to bring it back.
 */
const FORCED_OFF: ReadonlySet<FeatureFlagKey> = new Set([FeatureFlags.REFERRAL_CODE]);

/**
 * Local env override — forces a flag on/off without touching PostHog (and bypasses
 * PostHog's on-device flag cache). Set in .env, e.g.:
 *   EXPO_PUBLIC_FF_REFERRAL_CODE=false   # hide referral step everywhere
 *   EXPO_PUBLIC_FF_REFERRAL_CODE=true    # force it on
 * Leave unset to use the PostHog dashboard value.
 */
function envOverride(flag: FeatureFlagKey): boolean | undefined {
  if (FORCED_OFF.has(flag)) return false;
  const raw: Record<FeatureFlagKey, string | undefined> = {
    "founder-circle": process.env.EXPO_PUBLIC_FF_FOUNDER_CIRCLE,
    "referral-code": process.env.EXPO_PUBLIC_FF_REFERRAL_CODE,
    "reels": process.env.EXPO_PUBLIC_FF_REELS,
    "make-offer": process.env.EXPO_PUBLIC_FF_MAKE_OFFER,
    "influencer": process.env.EXPO_PUBLIC_FF_INFLUENCER,
  };
  const v = raw[flag]?.toLowerCase();
  if (v === "true") return true;
  if (v === "false") return false;
  return undefined;
}

/** Returns true if the flag is enabled, false if disabled, false if not yet loaded. */
export function useFeatureFlag(flag: FeatureFlagKey): boolean {
  const posthog = usePostHog();
  return envOverride(flag) ?? posthog.isFeatureEnabled(flag) ?? false;
}

/**
 * Returns the raw flag value without a default — undefined means flags are still loading.
 * Use this when you need to distinguish "not loaded yet" from "definitively OFF",
 * e.g. in signup steps where skipping a step on a loading flag would be wrong.
 */
export function useFeatureFlagRaw(flag: FeatureFlagKey): boolean | undefined {
  const posthog = usePostHog();
  return envOverride(flag) ?? posthog.isFeatureEnabled(flag);
}

/** Returns the variant key for a multivariate flag, or undefined if not matched. */
export function useFeatureFlagVariant(flag: FeatureFlagKey): string | boolean | undefined {
  const posthog = usePostHog();
  return posthog.getFeatureFlag(flag);
}
