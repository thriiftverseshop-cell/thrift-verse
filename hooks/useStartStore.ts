import { SUPPORT_EMAIL } from "@/lib/support";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { Alert, Linking } from "react-native";

/**
 * The "Start a Store" rung (Settings card, My Orders footer). The app's Open
 * Store flow signs up a brand-new store account, so it can't upgrade a
 * signed-in closet — sending a closet there would start a second signup.
 * Until an upgrade exists, explain and point to support.
 */
export function useStartStore() {
  const router = useRouter();

  return useCallback(() => {
    Alert.alert(
      "Open a Store",
      "Upgrading a closet to a Store isn't in the app yet. Contact support and we'll help you set one up.",
      [
        { text: "Not now", style: "cancel" },
        {
          text: "Contact support",
          onPress: () => {
            if (SUPPORT_EMAIL) {
              Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Open a Store")}`).catch(() => {
                router.push("/settings/help-support" as never);
              });
            } else {
              router.push("/settings/help-support" as never);
            }
          },
        },
      ],
    );
  }, [router]);
}
