import { BackTopBar, EmptyState } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { useStorePerformance } from "@/hooks/useStorePerformance";
import { formatCount } from "@/lib/format-count";
import { isEarningsPeriod } from "@/lib/store-performance";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { TopSellersGroup } from "../TopSellersGroup";

/**
 * Top sellers (/performance/top-selling?period=7d): every product a store sold
 * in the period, ranked by what it netted. Opened from "View all" on store
 * Performance; it re-sums the store's orders for the same period.
 */
export function TopSellersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ period?: string }>();
  const performance = useStorePerformance(isEarningsPeriod(params.period) ? params.period : "7d");
  const { range, summary } = performance;
  const products = summary?.top_products ?? [];
  const back = () => (router.canGoBack() ? router.back() : router.replace("/performance" as never));

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Top sellers" onBack={back} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={performance.refreshing} onRefresh={performance.refresh} tintColor={colors.ink} />}
      >
        {performance.loading ? (
          <View style={styles.stack}>
            <SkeletonLoader width="100%" height={18} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={360} borderRadius={radius.card} />
          </View>
        ) : performance.failed ? (
          <InfoBox type="error" message="Your top sellers couldn't load. Pull down to try again." style={styles.error} />
        ) : products.length === 0 ? (
          <View style={styles.empty}>
            <EmptyState
              icon="chart"
              title="No sales in this period"
              description="Pick a longer period on Performance, or check back after your next delivery."
            />
          </View>
        ) : (
          <View style={styles.stack}>
            {/* body-sm = 15/21 */}
            <Typography variation="body-sm" style={styles.summary}>
              {`${range.label} · ${formatCount(products.length)} ${products.length === 1 ? "product" : "products"}, best earner first`}
            </Typography>
            <TopSellersGroup products={products} label="Ranked by net" />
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
  stack: { gap: spacing.md, paddingHorizontal: spacing.gutter, paddingTop: spacing.md },
  summary: { color: colors.inkSoft },
  error: { marginHorizontal: spacing.gutter, marginTop: spacing.md },
  empty: { flexGrow: 1, justifyContent: "center" },
});
