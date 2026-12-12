import { creatorParams, Events, track } from "@/lib/analytics/events";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { storeUrlFor } from "@/lib/open-store";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { Alert, Share } from "react-native";

/**
 * Share the signed-in user's public page ("store" for store accounts,
 * "closet" otherwise). No public link until seller setup is done — the page
 * would be empty and have no way to take payment.
 */
export function useShareProfile() {
  const router = useRouter();
  const profile = useAppSelector((state) => state.profile.profile);

  return useCallback(async () => {
    if (!profile?.store_username) return;
    const noun = profile.seller_type === "store" ? "store" : "closet";

    if (!isSellerOnboardingComplete(profile)) {
      Alert.alert("Set up selling first", `Finish your seller setup to get a shareable ${noun} link.`, [
        { text: "Not now", style: "cancel" },
        {
          text: "Set up selling",
          onPress: () => router.push("/(auth)/signup-step4?mode=seller-setup" as never),
        },
      ]);
      return;
    }

    const result = await Share.share({
      message: `Check out ${profile.name}'s ${noun} on Thriftverse: ${storeUrlFor(profile.store_username)}`,
    });
    if (result.action === Share.sharedAction) {
      track(Events.STORE_SHARED, { ...creatorParams(), share_target: "store", seller_id: profile.id, share_channel: result.activityType ?? "system_share" });
    }
  }, [profile, router]);
}
