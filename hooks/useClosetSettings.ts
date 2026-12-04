import { useAuth } from "@/contexts/AuthContext";
import { Events, track } from "@/lib/analytics/events";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { useShoppingPreferences } from "@/hooks/useShoppingPreferences";
import { formatRupees } from "@/lib/format-currency";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { picksLabels } from "@/lib/shopping-preferences";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";

const VERIFICATION_NOTES: Record<string, string> = {
  unverified: "Not verified",
  pending: "Under review",
  approved: "Verified",
  rejected: "Action needed",
};

/**
 * Closet Settings data: the values shown on each row, which optional rows
 * appear, and sign-out. Refreshes the profile on focus so the coin balance
 * is current after a top-up.
 */
export function useClosetSettings() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, signOut, hasPasswordAuth, getAuthProvider } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const showFounderCircle = useFeatureFlag(FeatureFlags.FOUNDER_CIRCLE);
  const showReferral = useFeatureFlag(FeatureFlags.REFERRAL_CODE);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const picks = picksLabels(useShoppingPreferences().preferences);
  const userId = user?.id;

  useFocusEffect(
    useCallback(() => {
      if (userId) dispatch(fetchUserProfile(userId));
    }, [userId, dispatch]),
  );

  const provider = getAuthProvider();
  const offer = profile?.offer_code_object;

  return {
    coins: profile?.thriftcoin ?? 0,
    addressNote: profile?.seller_data?.district ?? (profile?.address ? "Saved" : "Add"),
    /** "Clothing, Size M" — or the first two and a count when there are more. */
    picksNote: picks.length === 0 ? "Add" : picks.length <= 2 ? picks.join(", ") : `${picks.slice(0, 2).join(", ")} +${picks.length - 2}`,
    /** Seller setup done — can list, has payouts. */
    sellerReady: isSellerOnboardingComplete(profile),
    /** What can be withdrawn right now. */
    earningsNote: `${formatRupees(Math.floor(Number(profile?.revenue?.confirmedAmount) || 0))} available`,
    paymentNote: profile?.payment_username ? "eSewa linked" : "Add",
    offerNote: offer ? `${offer.discountPercent}% off live` : "Create",
    verificationNote: VERIFICATION_NOTES[profile?.verification_status ?? "unverified"] ?? "Not verified",
    passwordNote: hasPasswordAuth()
      ? undefined
      : provider === "google"
        ? "Via Google"
        : provider === "apple"
          ? "Via Apple"
          : "Via provider",
    showFounderCircle,
    showReferral,
    signOutOpen,
    signingOut,
    openSignOut: () => setSignOutOpen(true),
    closeSignOut: () => setSignOutOpen(false),
    /** AuthContext.signOut also drops this device's push token. */
    confirmSignOut: async () => {
      setSigningOut(true);
      await signOut();
      track(Events.LOGOUT);
      setSigningOut(false);
      setSignOutOpen(false);
      if (router.canDismiss()) router.dismissAll();
      router.replace("/(auth)/signin" as never);
    },
  };
}
