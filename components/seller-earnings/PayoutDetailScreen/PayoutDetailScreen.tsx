import { StatusBadge } from "@/components/_atomic/atoms";
import { BackTopBar, CopyChip, EmptyState, InfoCard, NoticeCard, ProgressSteps } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { usePayoutDetail } from "@/hooks/usePayoutDetail";
import { formatRupees } from "@/lib/format-currency";
import { PAYOUT_BADGE, PAYOUT_NOTE, type Payout } from "@/lib/seller-earnings";
import { useRouter } from "expo-router";
import React from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { PayoutDetailScreenProps } from "./PayoutDetailScreen.types";

const STEPS = ["Requested", "Approved", "Released"];
const CURRENT: Record<Payout["status"], number> = { pending: 1, approved: 2, released: 3, rejected: 1 };

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

/** One withdrawal (Flow 01): the amount, how far along it is, and the details the team filled in. */
export function PayoutDetailScreen({ id }: PayoutDetailScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { payout, loading, failed, missing, refreshing, refresh } = usePayoutDetail(id);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/earnings" as never));

  // Dates run long, so they read as lines rather than table cells.
  const timeline = payout
    ? [
        `Requested ${when(payout.created_at)}`,
        payout.processed_at ? `${payout.status === "rejected" ? "Declined" : "Approved"} ${when(payout.processed_at)}` : "",
        payout.released_at ? `Released ${when(payout.released_at)}` : "",
        payout.notes ? `Your note: ${payout.notes}` : "",
      ]
    : [];

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Withdrawal" onBack={back} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        {loading ? (
          <View style={styles.stack}>
            <SkeletonLoader width="100%" height={120} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={200} borderRadius={radius.card} />
          </View>
        ) : failed ? (
          <InfoBox type="error" message="This withdrawal couldn't load. Pull down to try again." />
        ) : missing || !payout ? (
          <View style={styles.empty}>
            <EmptyState icon="wallet" title="Withdrawal not found" description="It may have been removed. Your balance is on the Earnings screen." />
          </View>
        ) : (
          <View style={styles.stack}>
            <View style={styles.hero}>
              {/* display = 36/42 */}
              <Typography variation="display" style={styles.amount} selectable>
                {formatRupees(payout.amount)}
              </Typography>
              <StatusBadge label={PAYOUT_BADGE[payout.status].label} tone={PAYOUT_BADGE[payout.status].tone} />
            </View>

            {payout.status === "rejected" ? (
              <NoticeCard
                tone="error"
                title="Request declined"
                lines={[payout.admin_notes ?? "", `${formatRupees(payout.amount)} went back to your available balance.`]}
              />
            ) : (
              <>
                <ProgressSteps steps={STEPS} current={CURRENT[payout.status]} />
                <NoticeCard
                  tone={payout.status === "released" ? "success" : "info"}
                  title={PAYOUT_NOTE[payout.status]}
                  lines={[payout.admin_notes ?? ""]}
                />
              </>
            )}

            <InfoCard label="Paid to" title={payout.payment_method ? `eSewa · ${payout.payment_method}` : "eSewa"} lines={timeline} />
            {payout.transaction_id ? <CopyChip label="Transaction ID" value={payout.transaction_id} /> : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  stack: { gap: spacing.md },
  hero: { alignItems: "center", gap: 8, paddingVertical: spacing.md },
  amount: { color: colors.ink, fontVariant: ["tabular-nums"] },
  empty: { flexGrow: 1, justifyContent: "center", paddingBottom: spacing.xxl },
});
