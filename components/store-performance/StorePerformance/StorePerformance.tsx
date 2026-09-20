import { BackTopBar, EmptyState, NoticeCard } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { RevenueHero } from "@/components/seller-performance";
import { colors, radius, spacing } from "@/constants/tokens";
import { useStorePerformance } from "@/hooks/useStorePerformance";
import { useRouter } from "expo-router";
import React from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { DaysGroup } from "../DaysGroup";
import { PerformanceTiles } from "../PerformanceTiles";
import { PeriodChips } from "../PeriodChips";
import { TopSellersGroup } from "../TopSellersGroup";

/** Best sellers listed before "View all". */
const TOP_SHOWN = 5;

/**
 * Performance for store accounts in Seller view (/performance): net revenue
 * for a period against the one before, the daily trend, order numbers, the
 * days that sold, a growth insight and the best sellers. Built from the same
 * pieces as the closet's PerformanceScreen, on the store's completed orders.
 */
export function StorePerformance() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const performance = useStorePerformance();
  const { period, range, summary, chart, delta, insight } = performance;
  const totals = summary?.totals;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/home" as never));

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Performance" onBack={back} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={performance.refreshing} onRefresh={performance.refresh} tintColor={colors.ink} />}
      >
        <PeriodChips value={period} onChange={performance.setPeriod} />

        {performance.loading ? (
          <View style={styles.skeletons}>
            <SkeletonLoader width="100%" height={260} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={92} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={92} borderRadius={radius.card} />
          </View>
        ) : performance.failed || !summary || !totals ? (
          <View style={styles.stack}>
            <InfoBox type="error" message="Your numbers couldn't load. Pull down to try again." />
          </View>
        ) : (
          <View style={styles.stack}>
            <RevenueHero
              periodLabel={range.label}
              net={totals.net}
              orderCount={totals.order_count}
              delta={delta}
              previousLabel={range.previousLabel}
              chart={chart}
            />

            <PerformanceTiles orderCount={totals.order_count} aov={totals.aov} itemsSold={totals.items_sold} delta={delta} />

            {totals.order_count === 0 ? (
              <EmptyState
                icon="chart"
                title="No sales in this period"
                description="Pick a longer period, or check back after your next delivery."
              />
            ) : period === "today" ? null : (
              <DaysGroup key={period} series={summary.series} />
            )}

            {insight ? <NoticeCard tone={insight.tone} title="Growth insight" lines={[insight.message]} /> : null}

            <TopSellersGroup
              products={summary.top_products}
              limit={TOP_SHOWN}
              onViewAll={() => router.push(`/performance/top-selling?period=${period}` as never)}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1 },
  skeletons: { gap: 12, paddingHorizontal: spacing.gutter },
  stack: { gap: spacing.md, paddingHorizontal: spacing.gutter },
});
