import { InfluencerScreen } from "@/components/settings-screens";
import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { Redirect } from "expo-router";

/**
 * Apply to be an influencer, or switch views once approved — see components/settings-screens.
 * Behind the influencer flag: with it off, a link or notification lands on Settings instead.
 */
export default function InfluencerRoute() {
  const enabled = useFeatureFlagRaw(FeatureFlags.INFLUENCER);
  if (enabled === false) return <Redirect href="/settings" />;
  // Flags still loading — show nothing rather than flash the screen.
  if (enabled === undefined) return null;
  return <InfluencerScreen />;
}
