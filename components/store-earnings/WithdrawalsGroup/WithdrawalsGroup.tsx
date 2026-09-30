import { EmptyState, GroupLink, ListGroup, PayoutRow } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { payoutRow } from "../payoutModels";
import type { WithdrawalsGroupProps } from "./WithdrawalsGroup.types";

/**
 * A store's withdrawal requests as PayoutRows — where each stands, when it was
 * made, the reason or TXN, and the amount — each opening its detail. Store
 * Earnings shows the latest few with "View all"; All transactions shows the
 * filtered list.
 */
export function WithdrawalsGroup({ label, payouts, loading, empty, onViewAll, onOpenPayout }: WithdrawalsGroupProps) {
  if (loading) {
    return <SkeletonLoader height={216} borderRadius={radius.card} />;
  }

  return (
    <ListGroup label={label} action={onViewAll ? <GroupLink label="View all" onPress={onViewAll} /> : undefined}>
      {payouts.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState icon="wallet" title={empty.title} description={empty.description} />
        </View>
      ) : (
        payouts.map((payout) => {
          const row = payoutRow(payout);
          return (
            <PayoutRow
              key={payout.id}
              title={row.title}
              meta={row.meta}
              amount={row.amount}
              badge={row.badge}
              onPress={() => onOpenPayout(payout)}
            />
          );
        })
      )}
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  empty: { paddingVertical: spacing.sm },
});
