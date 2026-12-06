import {
  offerCodeSummary,
  providerNote,
  referralCodeFor,
  verificationBadge,
} from "@/components/store-settings/storeSettingsModels";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import { fetchMyReelStats } from "@/lib/reels";
import type { MyReelStats } from "@/lib/types/reels";
import { revenueOf } from "@/lib/seller-earnings";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";

/**
 * Store Settings (Seller view) data: the value on each row — verification
 * state, the live offer code, the invite code, how the account signs in —
 * which flagged rows appear, and log-out. Refreshes the profile on focus so
 * a new offer code or verification result shows when you come back.
 */
export function useStoreSettings() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { user, signOut, hasPasswordAuth, getAuthProvider } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const showFounderCircle = useFeatureFlag(FeatureFlags.FOUNDER_CIRCLE);
  const showReferral = useFeatureFlag(FeatureFlags.REFERRAL_CODE);
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  const [reels, setReels] = useState<{ userId: string; stats: MyReelStats | null } | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const userId = user?.id;

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      dispatch(fetchUserProfile(userId));
      if (reelsEnabled) fetchMyReelStats().then((stats) => setReels({ userId, stats }));
    }, [userId, reelsEnabled, dispatch]),
  );

  const canChangePassword = hasPasswordAuth();

  const confirmSignOut = async () => {
    setSigningOut(true);
    try {
      // AuthContext.signOut also drops this device's push token.
      await signOut();
      track(Events.LOGOUT);
    } catch {
      toast.error("Couldn't log out. Check your connection and try again.");
      return;
    } finally {
      setSigningOut(false);
    }
    setSignOutOpen(false);
    if (router.canDismiss()) router.dismissAll();
    router.replace("/(auth)/signin" as never);
  };

  const reelCount = reels && reels.userId === userId ? (reels.stats?.total ?? null) : null;

  return {
    reelsEnabled,
    /** "12 reels" beside the studio row; nothing until the count lands. */
    reelsNote: reelCount === null ? undefined : `${formatCount(reelCount)} ${reelCount === 1 ? "reel" : "reels"}`,
    /** What can be withdrawn right now. */
    earningsNote: `${formatRupees(Math.floor(revenueOf(profile?.revenue).confirmedAmount))} available`,
    paymentNote: profile?.payment_username ? "eSewa linked" : "Add",
    verification: verificationBadge(profile?.verification_status),
    offer: offerCodeSummary(profile?.offer_code_object),
    /** null while the REFERRAL_CODE flag is off — the row hides. */
    referralCode: showReferral ? referralCodeFor(profile?.store_username) : null,
    /** OAuth accounts have no password here; the row says how they sign in instead. */
    canChangePassword,
    passwordNote: canChangePassword ? undefined : providerNote(getAuthProvider()),
    showFounderCircle,
    signOutOpen,
    signingOut,
    openSignOut: () => setSignOutOpen(true),
    closeSignOut: () => setSignOutOpen(false),
    confirmSignOut,
  };
}
