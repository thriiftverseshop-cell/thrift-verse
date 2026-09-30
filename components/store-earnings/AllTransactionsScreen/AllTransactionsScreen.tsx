import { BackTopBar, MetricTile, SelectableChip } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { colors, radius, spacing } from "@/constants/tokens";
import { useStorePayouts } from "@/hooks/useStorePayouts";
import { formatRupees } from "@/lib/format-currency";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { matchesPayoutFilter, PAYOUT_FILTERS, payoutsEmpty, payoutTotals, type PayoutFilter } from "../payoutModels";
import { WithdrawalsGroup } from "../WithdrawalsGroup";

/**
 * All transactions (store Earnings → "View all"): every withdrawal request,
 * with what's under review, sent and turned down, and a filter by status.
 * Each row opens the request's detail.
 */
export function AllTransactionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { payouts, loading, failed, refreshing, refresh } = useStorePayouts();
  const [filter, setFilter] = useState<PayoutFilter>("all");

  const totals = useMemo(() => payoutTotals(payouts), [payouts]);
  const shown = useMemo(() => payouts.filter((payout) => matchesPayoutFilter(payout, filter)), [payouts, filter]);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/earnings" as never));

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="All transactions" onBack={back} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        {failed ? (
          <InfoBox type="error" message="Your transactions couldn't load. Pull down to try again." style={styles.error} />
        ) : null}

        <View style={[styles.tiles, styles.gutter]}>
          {loading ? (
            <SkeletonLoader height={92} borderRadius={radius.card} />
          ) : (
            <>
              <MetricTile label="Pending" value={formatRupees(totals.pending)} tone={totals.pending > 0 ? "warning" : "default"} hint="Under review" />
              <MetricTile label="Released" value={formatRupees(totals.released)} tone={totals.released > 0 ? "success" : "default"} hint="Sent to eSewa" />
              <MetricTile label="Rejected" value={formatRupees(totals.rejected)} tone={totals.rejected > 0 ? "error" : "default"} hint="Back in balance" />
            </>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          accessibilityRole="radiogroup"
        >
          {PAYOUT_FILTERS.map((option) => (
            <SelectableChip
              key={option.value}
              size="sm"
              label={option.label}
              count={loading ? undefined : payouts.filter((payout) => matchesPayoutFilter(payout, option.value)).length}
              selected={option.value === filter}
              onPress={() => setFilter(option.value)}
            />
          ))}
        </ScrollView>

        <View style={styles.gutter}>
          <WithdrawalsGroup
            payouts={shown}
            loading={loading}
            empty={payoutsEmpty(filter)}
            onOpenPayout={(payout) => router.push(`/earnings/payment/${payout.id}` as never)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1, paddingTop: spacing.md },
  error: { marginHorizontal: spacing.gutter, marginBottom: spacing.md },
  gutter: { paddingHorizontal: spacing.gutter },
  tiles: { flexDirection: "row", gap: spacing.sm },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingVertical: spacing.md },
});
