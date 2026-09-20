import { BackTopBar, CalloutCard, CircleIconButton, TabTitleBar } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { useStoreTabBarClearance } from "@/components/navigation/StoreTabBar";
import { WithdrawSheet } from "@/components/seller-earnings";
import { colors, radius, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { useStoreEarnings } from "@/hooks/useStoreEarnings";
import { formatRupees } from "@/lib/format-currency";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { EarningsSummary } from "../EarningsSummary";
import { PayoutAccountCard } from "../PayoutAccountCard";
import { payoutHandle, payoutsEmpty } from "../payoutModels";
import { WithdrawalsGroup } from "../WithdrawalsGroup";
import type { StoreEarningsScreenProps } from "./StoreEarningsScreen.types";

const PREVIEW = 3;

/**
 * Earnings for store accounts in Seller view: the balance with Withdraw,
 * lifetime / pending / withdrawn, the eSewa account payouts go to (or a prompt
 * to add one), and the latest withdrawal requests. A tab with the reels flag
 * off; otherwise opened full-screen (`onBack`) from Home, Profile and
 * Settings. Closet accounts get components/seller-earnings on the same route.
 * Data lives in useStoreEarnings; this file only lays the sections out.
 */
export function StoreEarningsScreen({ onBack }: StoreEarningsScreenProps) {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { tourRef, ...earnings } = useStoreEarnings();
  const tabClearance = useStoreTabBarClearance();
  const bottomPadding = onBack ? insets.bottom + spacing.lg : tabClearance;
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const openPaymentMethod = () => router.push("/settings/payment-method" as never);
  const openNotifications = () => router.push("/notifications" as never);
  const handle = earnings.paymentUsername ? payoutHandle(earnings.paymentUsername) : null;
  const paymentButton = <CircleIconButton icon="card" accessibilityLabel="Payment method" onPress={openPaymentMethod} />;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      {onBack ? (
        // Full-screen: one action fits beside the centred title; the bell is on Home and Profile.
        <BackTopBar title="Earnings" onBack={onBack} right={paymentButton} />
      ) : (
        <TabTitleBar
          title="Earnings"
          actions={
            <>
              {paymentButton}
              <CircleIconButton
                icon="bell"
                showDot={earnings.hasUnreadNotifications}
                accessibilityLabel={earnings.hasUnreadNotifications ? "Notifications, unread" : "Notifications"}
                onPress={openNotifications}
              />
            </>
          }
        />
      )}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={earnings.refreshing} onRefresh={earnings.refresh} tintColor={colors.ink} />}
      >
        {earnings.failed ? (
          <InfoBox type="error" message="Some of your earnings couldn't load. Pull down to try again." style={styles.error} />
        ) : null}

        {!earnings.ready ? (
          <View style={styles.skeletons}>
            <SkeletonLoader width="100%" height={132} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={92} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={96} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={216} borderRadius={radius.card} />
          </View>
        ) : (
          <View style={styles.stack}>
            <View style={styles.gutter}>
              <View ref={tourRef} collapsable={false}>
                <EarningsSummary
                  confirmed={earnings.confirmed}
                  pending={earnings.pending}
                  withdrawn={earnings.withdrawn}
                  totalEarned={earnings.totalEarned}
                  hasPayoutAccount={earnings.hasPayoutAccount}
                  onWithdraw={() => setWithdrawOpen(true)}
                />
              </View>
            </View>

            {earnings.hasPayoutAccount && handle ? (
              <View style={styles.gutter}>
                <PayoutAccountCard handle={handle} qrImageUri={earnings.qrImage} onChange={openPaymentMethod} />
              </View>
            ) : (
              <CalloutCard
                title="Add your eSewa details"
                description="Link your eSewa wallet to receive withdrawals."
                actionLabel="Add"
                onPress={openPaymentMethod}
              />
            )}

            <View style={styles.gutter}>
              <WithdrawalsGroup
                label="Withdrawals"
                payouts={earnings.payouts.slice(0, PREVIEW)}
                loading={earnings.payoutsLoading}
                empty={payoutsEmpty("all")}
                onViewAll={earnings.payouts.length > PREVIEW ? () => router.push("/earnings/all-transactions" as never) : undefined}
                onOpenPayout={(payout) => router.push(`/earnings/payment/${payout.id}` as never)}
              />
            </View>
          </View>
        )}
      </ScrollView>

      <WithdrawSheet
        visible={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        available={earnings.confirmed}
        paymentUsername={handle}
        onWithdraw={earnings.withdraw}
        onDone={(amount) => toast.success(`Withdrawal of ${formatRupees(amount)} requested`)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1 },
  error: { marginHorizontal: spacing.gutter, marginTop: spacing.md },
  skeletons: { gap: 12, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  stack: { gap: spacing.lg, paddingTop: spacing.md },
  gutter: { paddingHorizontal: spacing.gutter },
});
