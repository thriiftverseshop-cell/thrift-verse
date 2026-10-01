import { EmptyState, ListGroup, MetricTile, PayoutRow } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { shortDate } from "@/lib/my-orders";
import { PAYOUT_BADGE } from "@/lib/seller-earnings";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PayoutsTabProps } from "./PayoutsTab.types";

/** Earnings → Payouts: every withdrawal you've asked for and where it stands. */
export function PayoutsTab({ payouts, requested, withdrawn, onOpenPayout }: PayoutsTabProps) {
  if (payouts.length === 0) {
    return (
      <View style={styles.empty}>
        <EmptyState icon="wallet" title="No withdrawals yet" description="Withdraw your available balance and track it here." />
      </View>
    );
  }

  return (
    <View style={styles.tab}>
      <View style={styles.tiles}>
        <MetricTile label="Requested" value={formatRupees(requested)} tone={requested > 0 ? "warning" : "default"} hint="Being processed" />
        <MetricTile label="Paid out" value={formatRupees(withdrawn)} hint="All time" />
      </View>

      <ListGroup label="Withdrawals">
        {payouts.map((payout) => (
          <PayoutRow
            key={payout.id}
            title="Withdrawal to eSewa"
            meta={`Requested ${shortDate(payout.created_at)}${payout.payment_method ? ` · ${payout.payment_method}` : ""}`}
            amount={`− ${formatRupees(payout.amount)}`}
            badge={PAYOUT_BADGE[payout.status] ?? PAYOUT_BADGE.pending}
            onPress={() => onOpenPayout(payout)}
          />
        ))}
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flexGrow: 1, gap: spacing.lg, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  tiles: { flexDirection: "row", gap: spacing.sm },
  empty: { flexGrow: 1, justifyContent: "center", paddingBottom: spacing.xxl },
});
