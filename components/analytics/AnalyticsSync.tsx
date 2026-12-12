import { setClarityTags, setClarityUser } from "@/lib/analytics/clarity";
import { Events, setAnalyticsContext, track, type ActiveRole } from "@/lib/analytics/events";
import { captureReferralFromUrl } from "@/lib/analytics/referral";
import { accountTypeFor, activeRoleFor, rolesFor, trackAppOpen, trackScreen } from "@/lib/analytics/session";
import { handleBackground, handleForeground, restoreSavedEvents } from "@/lib/analytics/sink";
import { useAppSelector } from "@/store/hooks";
import * as Application from "expo-application";
import { useSegments } from "expo-router";
import * as Updates from "expo-updates";
import { useEffect, useRef } from "react";
import { AppState, Linking } from "react-native";

/**
 * Feeds Clarity and the Supabase analytics events the who and the where of a session:
 * - the signed-in user's id and account labels (account type, roles, active
 *   role, verified, district, app build), so reports and recordings can be
 *   split by buyer / seller / influencer;
 * - the current screen, because on its own each SDK sees one native screen
 *   for the whole Expo Router app;
 * - app opens, role changes, and referral links the app was opened with;
 * - when to send queued events (lib/analytics/sink.ts): on background, and
 *   any a previous run left unsent, on launch.
 * Must be rendered inside <Provider> (Redux).
 */
export function AnalyticsSync() {
  const user = useAppSelector((s) => s.auth.user);
  const profile = useAppSelector((s) => s.profile.profile);
  const homeMode = useAppSelector((s) => s.ui.homeMode);
  const homeModeRead = useAppSelector((s) => s.ui.hydrated);
  const segments = useSegments();
  const userId = user?.id ?? null;
  // The profile in the store can still be the previous account's for a moment.
  const ownProfile = profile && profile.id === userId ? profile : null;

  const roleInput = {
    signedIn: !!userId,
    sellerType: ownProfile?.seller_type,
    isInfluencer: ownProfile?.is_influencer === true,
    homeMode,
  };
  const activeRole = activeRoleFor(roleInput);
  const accountType = accountTypeFor(roleInput);
  const roles = rolesFor(roleInput);

  useEffect(() => {
    setClarityUser(userId);
    setAnalyticsContext({ userId, isInfluencer: roleInput.isInfluencer, activeRole, accountType, roles });

    const storeVerified =
      ownProfile?.seller_type === "store" ? (ownProfile.is_verified ? "yes" : "no") : null;
    const district = ownProfile?.seller_data?.district ?? null;
    setClarityTags({
      account_type: accountType,
      store_verified: storeVerified,
      district,
      founder: ownProfile?.is_founder ? "yes" : null,
      active_role: activeRole,
      influencer: roleInput.isInfluencer ? "yes" : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    userId,
    activeRole,
    accountType,
    roles,
    ownProfile?.is_verified,
    ownProfile?.seller_data?.district,
    ownProfile?.is_founder,
  ]);

  // user_role_changed: the same account switching what it acts as (an
  // influencer flipping Buyer/Seller view, a closet that opened a store) or
  // being approved as an influencer. Only once the profile — and for
  // influencers the saved view — has been read, so loading isn't a "change".
  const settled = !!ownProfile && (!roleInput.isInfluencer || (homeModeRead && homeMode !== null));
  const lastRole = useRef<{ userId: string; role: ActiveRole; influencer: boolean } | null>(null);
  useEffect(() => {
    if (!userId || !settled) {
      if (!userId) lastRole.current = null;
      return;
    }
    const before = lastRole.current;
    lastRole.current = { userId, role: activeRole, influencer: roleInput.isInfluencer };
    if (!before || before.userId !== userId) return;
    if (before.role !== activeRole) {
      track(Events.USER_ROLE_CHANGED, { previous_role: before.role, new_role: activeRole });
    }
    if (!before.influencer && roleInput.isInfluencer) {
      track(Events.USER_ROLE_CHANGED, { previous_role: before.role, new_role: "influencer" });
    }
  }, [userId, settled, activeRole, roleInput.isInfluencer]);

  useEffect(() => {
    const version = `${Application.nativeApplicationVersion ?? "?"} (${Application.nativeBuildVersion ?? "?"})`;
    setAnalyticsContext({ appVersion: version });
    setClarityTags({
      app_version: version,
      // Tells an OTA bundle apart from the one shipped in the store build.
      ota_update: Updates.updateId ? Updates.updateId.slice(0, 8) : "embedded",
    });
    void restoreSavedEvents();
    trackAppOpen("cold_start");

    // iOS can pass through "inactive" on the way back, so remember the
    // background visit rather than comparing with the last state only.
    let wasInBackground = false;
    const appState = AppState.addEventListener("change", (next) => {
      if (next === "background") {
        wasInBackground = true;
        void handleBackground();
      }
      if (next === "active" && wasInBackground) {
        wasInBackground = false;
        handleForeground();
        trackAppOpen("resume");
      }
    });

    // Referral links (?ref=<creator id>) the app was opened with.
    Linking.getInitialURL()
      .then((url) => captureReferralFromUrl(url))
      .catch(() => {});
    const links = Linking.addEventListener("url", ({ url }) => {
      void captureReferralFromUrl(url);
    });

    return () => {
      appState.remove();
      links.remove();
    };
  }, []);

  // The route pattern, not the URL: "product/[id]" groups every product into
  // one screen instead of thousands. Route groups like "(tabs)" are dropped.
  const screen = segments.filter((s) => !s.startsWith("(")).join("/") || "index";
  useEffect(() => {
    trackScreen(screen);
  }, [screen]);

  return null;
}
