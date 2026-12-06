import { useAuth } from "@/contexts/AuthContext";
import { useRefresh } from "@/hooks/useRefresh";
import { useStorePayouts } from "@/hooks/useStorePayouts";
import { useTourTarget } from "@/hooks/useTourTarget";
import { Events, track } from "@/lib/analytics/events";
import { requestWithdrawal, revenueOf, type WithdrawResult } from "@/lib/seller-earnings";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile, setProfile } from "@/store/profileSlice";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/**
 * Store Earnings (Seller view): the balance and payout account from the
 * profile, the withdrawal requests, and the onboarding-tour anchor on the
 * figures (constants/tourSteps.ts: earnings_overview). The profile and the
 * requests reload whenever the tab comes back into focus.
 */
export function useStoreEarnings() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const userId = user?.id;
  const profile = useAppSelector((state) => state.profile.profile);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const { payouts, loading: payoutsLoading, failed: payoutsFailed, reload } = useStorePayouts();
  const [profileFailed, setProfileFailed] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    const result = await dispatch(fetchUserProfile(userId));
    setProfileFailed(fetchUserProfile.rejected.match(result));
  }, [userId, dispatch]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await Promise.all([reload(), loadProfile()]);
    }, [reload, loadProfile]),
  );

  /** Files the request; the new balance comes back from the database, so the screen never guesses it. */
  const withdraw = useCallback(
    async (amount: number, note: string): Promise<WithdrawResult> => {
      const result = await requestWithdrawal(amount, note);
      if (result.ok) {
        track(Events.PAYOUT_REQUESTED);
        if (profile) dispatch(setProfile({ ...profile, revenue: result.revenue }));
        await Promise.all([reload(), loadProfile()]);
      }
      return result;
    },
    [dispatch, profile, reload, loadProfile],
  );

  // Onboarding tour: the figures only render once the profile is in, so
  // measure again when they appear.
  const ready = profile !== null;
  const tourRef = useTourTarget("earnings_overview", ready);

  const revenue = revenueOf(profile?.revenue);
  const paymentUsername = profile?.payment_username?.trim() || null;
  const qrImage = profile?.payment_qr_image || null;

  return {
    /** false until the profile (and so the balance) is known. */
    ready,
    /** Delivered and ready to withdraw. */
    confirmed: revenue.confirmedAmount,
    /** On its way to buyers; confirmed on delivery. */
    pending: revenue.pendingAmount,
    withdrawn: revenue.withdrawnAmount,
    /** Everything the store has made on Thriftverse. */
    totalEarned: revenue.pendingAmount + revenue.confirmedAmount + revenue.withdrawnAmount,
    paymentUsername,
    qrImage,
    /** Both the eSewa ID and its QR are needed before a payout can be sent. */
    hasPayoutAccount: Boolean(paymentUsername && qrImage),
    payouts,
    payoutsLoading,
    /** Something couldn't be loaded — show what we have and offer a retry. */
    failed: payoutsFailed || profileFailed,
    hasUnreadNotifications: unreadCount > 0,
    refreshing,
    refresh: onRefresh,
    withdraw,
    tourRef,
  };
}
