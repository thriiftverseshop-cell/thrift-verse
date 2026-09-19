import { BackTopBar, CircleIconButton, UnderlineTabs, type UnderlineTab } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { GuestGate } from "@/components/guest/GuestGate";
import { colors, radius, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useSellerEarnings } from "@/hooks/useSellerEarnings";
import { useTabBack } from "@/hooks/useTabBack";
import { formatRupees } from "@/lib/format-currency";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { OverviewTab } from "../OverviewTab";
import { PayoutsTab } from "../PayoutsTab";
import { SalesTab } from "../SalesTab";
import { WithdrawSheet } from "../WithdrawSheet";
import type { EarningsTab } from "./EarningsScreen.types";

const TABS: UnderlineTab<EarningsTab>[] = [
  { value: "overview", label: "Overview", icon: "chart" },
  { value: "sales", label: "Sales", icon: "tag" },
  { value: "payouts", label: "Payouts", icon: "wallet" },
];

const isTab = (value: unknown): value is EarningsTab => TABS.some((tab) => tab.value === value);

/**
 * Earnings (Flow 01): the closet seller's money in one place — what can be
 * withdrawn, every sale with what it netted, and every payout. Opened from
 * Settings, the profile's Sold count, and the earnings card on My Orders →
 * Selling (and on Home for store accounts in Buyer view).
 * `?tab=sales` lands on that tab.
 * Store accounts in Seller view keep their own screen on this route.
 */
export function EarningsScreen() {
  const router = useRouter();
  const goBack = useTabBack();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { isGuest } = useAuth();
  const params = useLocalSearchParams<{ tab?: string }>();
  const earnings = useSellerEarnings();
  const [tab, setTab] = useState<EarningsTab>(isTab(params.tab) ? params.tab : "overview");
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  // The route is a tab screen and stays mounted, so a later visit with another
  // `?tab=` has to move the screen too. Compared during render (not in an
  // effect), so the right tab is there on the first paint.
  const [seenParam, setSeenParam] = useState(params.tab);
  if (params.tab !== seenParam) {
    setSeenParam(params.tab);
    if (isTab(params.tab)) setTab(params.tab);
  }

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see your earnings"
        description="Track what your pieces earn and withdraw it to eSewa."
        icon="wallet"
        onBack={goBack}
        returnTo="/(tabs)/earnings"
      />
    );
  }

  const openSale = (order: { id: string }) => router.push(`/order/${order.id}` as never);
  const addItem = () => router.push("/(tabs)/product" as never);
  const openPaymentMethod = () => router.push("/settings/payment-method" as never);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title="Earnings"
        onBack={goBack}
        right={<CircleIconButton icon="card" accessibilityLabel="Payment method" onPress={openPaymentMethod} />}
      />
      <UnderlineTabs tabs={TABS} value={tab} onChange={setTab} fill />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={earnings.refreshing} onRefresh={earnings.refresh} tintColor={colors.ink} />}
      >
        {earnings.failed ? (
          <InfoBox type="error" message="Some of your earnings couldn't load. Pull down to try again." style={styles.error} />
        ) : null}

        {earnings.loading ? (
          <View style={styles.skeletons}>
            <SkeletonLoader width="100%" height={132} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={92} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={220} borderRadius={radius.card} />
          </View>
        ) : tab === "overview" ? (
          <OverviewTab
            available={earnings.available}
            pending={earnings.pending}
            withdrawn={earnings.withdrawn}
            month={earnings.month}
            monthLabel={earnings.monthLabel}
            paymentUsername={earnings.paymentUsername}
            canWithdraw={earnings.canWithdraw}
            sales={earnings.sales.all}
            onWithdraw={() => setWithdrawOpen(true)}
            onLinkPayment={openPaymentMethod}
            onOpenPerformance={() => router.push("/performance" as never)}
            onSeeAllSales={() => setTab("sales")}
            onOpenSale={openSale}
            onAddItem={addItem}
          />
        ) : tab === "sales" ? (
          <SalesTab ongoing={earnings.sales.ongoing} past={earnings.sales.past} onOpenSale={openSale} onAddItem={addItem} />
        ) : (
          <PayoutsTab
            payouts={earnings.payouts}
            requested={earnings.requested}
            withdrawn={earnings.withdrawn}
            onOpenPayout={(payout) => router.push(`/earnings/payout/${payout.id}` as never)}
          />
        )}
      </ScrollView>

      <WithdrawSheet
        visible={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        available={earnings.available}
        paymentUsername={earnings.paymentUsername}
        onWithdraw={earnings.withdraw}
        onDone={(amount) => {
          toast.success(`Withdrawal of ${formatRupees(amount)} requested`);
          setTab("payouts");
        }}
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
});
