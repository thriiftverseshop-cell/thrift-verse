import { BalanceCard, MetricTile } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { StyleSheet, View } from "react-native";
import { pendingNote, withdrawGate } from "../payoutModels";
import type { EarningsSummaryProps } from "./EarningsSummary.types";

/**
 * Top of store Earnings — the four figures: what's ready to withdraw (with
 * the Withdraw button, and why it's off when it is), then lifetime earnings,
 * money still in transit, and what's been paid out.
 */
export function EarningsSummary({ confirmed, pending, withdrawn, totalEarned, hasPayoutAccount, onWithdraw }: EarningsSummaryProps) {
  const gate = withdrawGate(confirmed, hasPayoutAccount);

  return (
    <View style={styles.stack}>
      <BalanceCard
        label="Ready to withdraw"
        amount={formatRupees(confirmed)}
        note={pendingNote(pending)}
        actionLabel="Withdraw"
        onAction={onWithdraw}
        disabled={gate.disabled}
        caption={gate.caption}
      />
      <View style={styles.tiles}>
        <MetricTile label="Total earned" value={formatRupees(totalEarned)} hint="Lifetime" />
        <MetricTile label="Pending" value={formatRupees(pending)} tone={pending > 0 ? "warning" : "default"} hint="In transit" />
        <MetricTile label="Withdrawn" value={formatRupees(withdrawn)} hint="Paid out" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  tiles: { flexDirection: "row", gap: spacing.sm },
});
