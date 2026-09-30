import { ReferralScreen } from "@/components/settings-screens";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { Redirect } from "expo-router";

/** Invite friends — the screen lives in components/settings-screens. */
export default function ReferralRoute() {
  // Stale deep links land back on settings while the feature is off.
  if (!useFeatureFlag(FeatureFlags.REFERRAL_CODE)) return <Redirect href="/settings" />;
  return <ReferralScreen />;
}
