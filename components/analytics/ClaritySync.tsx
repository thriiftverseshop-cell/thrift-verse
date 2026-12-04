import { setClarityScreen, setClarityTags, setClarityUser } from "@/lib/analytics/clarity";
import { useAppSelector } from "@/store/hooks";
import * as Application from "expo-application";
import { useSegments } from "expo-router";
import * as Updates from "expo-updates";
import { useEffect } from "react";

/**
 * Feeds Clarity the who and the where of a session:
 * - the signed-in user's id and account labels, so recordings can be filtered
 *   by closet / store / buyer, verified or not, district and app build;
 * - the current screen, because on its own Clarity sees one native activity
 *   (Android) or view controller (iOS) for the whole Expo Router app.
 * Must be rendered inside <Provider> (Redux).
 */
export function ClaritySync() {
  const user = useAppSelector((s) => s.auth.user);
  const profile = useAppSelector((s) => s.profile.profile);
  const segments = useSegments();
  const userId = user?.id ?? null;

  useEffect(() => {
    setClarityUser(userId);

    // No seller_type means the account only buys.
    const accountType = !userId ? "guest" : (profile?.seller_type ?? "buyer");
    setClarityTags({
      account_type: accountType,
      store_verified:
        profile?.seller_type === "store"
          ? profile.is_verified
            ? "yes"
            : "no"
          : null,
      district: profile?.seller_data?.district ?? null,
      founder: profile?.is_founder ? "yes" : null,
    });
  }, [
    userId,
    profile?.seller_type,
    profile?.is_verified,
    profile?.seller_data?.district,
    profile?.is_founder,
  ]);

  useEffect(() => {
    const build = `${Application.nativeApplicationVersion ?? "?"} (${Application.nativeBuildVersion ?? "?"})`;
    setClarityTags({
      app_version: build,
      // Tells an OTA bundle apart from the one shipped in the store build.
      ota_update: Updates.updateId ? Updates.updateId.slice(0, 8) : "embedded",
    });
  }, []);

  // The route pattern, not the URL: "product/[id]" groups every product into
  // one screen instead of thousands. Route groups like "(tabs)" are dropped.
  const screen = segments.filter((s) => !s.startsWith("(")).join("/") || "index";
  useEffect(() => {
    setClarityScreen(screen);
  }, [screen]);

  return null;
}
