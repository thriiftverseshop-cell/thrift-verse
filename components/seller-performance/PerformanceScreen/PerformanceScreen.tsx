import { BackTopBar, EmptyState, GroupLink, ListGroup, MetricTile, SelectableChip } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { GuestGate } from "@/components/guest/GuestGate";
import { colors, radius, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useSellerPerformance } from "@/hooks/useSellerPerformance";
import { dayLabel, MORE_PERIODS, QUICK_PERIODS } from "@/lib/earnings-period";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { DayRow } from "../DayRow";
import { PeriodSheet } from "../PeriodSheet";
import { RevenueHero } from "../RevenueHero";
import { TopProductRow } from "../TopProductRow";

/** Days listed before "Show all". */
const DAYS_SHOWN = 7;

/**
 * Performance (Flow 01): how selling is going over a period — net revenue
 * against the period before, the daily trend, order numbers, the days that
 * sold, and the pieces that sold best. Opened from Earnings and Settings.
 * Store accounts in Seller view keep their own screen on this route.
 */
export function PerformanceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const performance = useSellerPerformance();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [allDays, setAllDays] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/home" as never));

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see your performance"
        description="See what sells, when, and how much it earns you."
        icon="chart"
        onBack={back}
        returnTo="/performance"
      />
    );
  }

  const { period, range, summary, chart, delta } = performance;
  const more = MORE_PERIODS.find((option) => option.value === period);
  const totals = summary?.totals;
  const soldDays = (summary?.series ?? []).filter((point) => point.orders > 0).reverse();
  const days = allDays ? soldDays : soldDays.slice(0, DAYS_SHOWN);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Performance" onBack={back} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={performance.refreshing} onRefresh={performance.refresh} tintColor={colors.ink} />}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          accessibilityRole="radiogroup"
        >
          {QUICK_PERIODS.map((option) => (
            <SelectableChip
              key={option.value}
              size="sm"
              label={option.label}
              selected={option.value === period}
              onPress={() => {
                setAllDays(false);
                performance.setPeriod(option.value);
              }}
            />
          ))}
          <SelectableChip
            size="sm"
            label={more?.label ?? "More"}
            trailingIcon="chevron-down"
            selected={!!more}
            onPress={() => setSheetOpen(true)}
            accessibilityLabel={more ? `${more.label}, change range` : "More ranges"}
          />
        </ScrollView>

        {performance.loading ? (
          <View style={styles.stack}>
            <SkeletonLoader width="100%" height={260} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={92} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={92} borderRadius={radius.card} />
          </View>
        ) : performance.failed || !totals ? (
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

            <View style={styles.grid}>
              <View style={styles.tiles}>
                <MetricTile label="Orders" value={formatCount(totals.order_count)} hint="Not cancelled" />
                <MetricTile label="Avg order" value={formatRupees(Math.round(totals.aov))} hint="Net per order" />
              </View>
              <View style={styles.tiles}>
                <MetricTile label="Items sold" value={formatCount(totals.items_sold)} hint="Across orders" />
                <MetricTile label="Refunds" value={formatRupees(totals.refunds)} tone={totals.refunds > 0 ? "error" : "default"} hint="In this period" />
              </View>
            </View>

            {totals.order_count === 0 ? (
              <EmptyState icon="chart" title="No sales in this period" description="Try a longer range, or list something new." />
            ) : (
              <>
                {period === "today" ? null : (
                  <ListGroup
                    label="By day"
                    action={
                      soldDays.length > DAYS_SHOWN ? (
                        <GroupLink label={allDays ? "Show less" : "Show all"} onPress={() => setAllDays((open) => !open)} />
                      ) : undefined
                    }
                  >
                    {days.map((point) => (
                      <DayRow
                        key={point.day}
                        day={dayLabel(point.day)}
                        meta={`${formatCount(point.orders)} ${point.orders === 1 ? "order" : "orders"}`}
                        amount={formatRupees(Math.round(point.net))}
                      />
                    ))}
                  </ListGroup>
                )}

                <ListGroup label="Top sellers">
                  {(summary?.top_products ?? []).map((product, index) => (
                    <TopProductRow
                      key={product.product_id}
                      rank={index + 1}
                      thumb={product.cover_image ? getProductImageUrl(product.cover_image) : undefined}
                      title={product.title}
                      meta={`${formatCount(product.qty)} sold`}
                      amount={formatRupees(product.net)}
                      onPress={() => router.push(`/product/${product.product_id}` as never)}
                    />
                  ))}
                </ListGroup>
              </>
            )}
          </View>
        )}
      </ScrollView>

      <PeriodSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        value={period}
        onSelect={(next) => {
          setAllDays(false);
          performance.setPeriod(next);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingVertical: spacing.md },
  stack: { gap: spacing.md, paddingHorizontal: spacing.gutter },
  grid: { gap: spacing.sm },
  tiles: { flexDirection: "row", gap: spacing.sm },
});
