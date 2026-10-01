import {
  BalanceCard,
  CalloutCard,
  GroupLink,
  ListGroup,
  MetricTile,
  OrderHistoryRow,
  SectionHeader,
  TotalsCard,
  type TotalsRow,
} from "@/components/_atomic/molecules";
import { OrdersEmpty } from "@/components/my-orders/OrdersEmpty";
import { salesRow } from "@/components/my-orders/orderCardModels";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import { orderThumbs, orderTitle } from "@/lib/my-orders";
import { MIN_WITHDRAWAL } from "@/lib/seller-earnings";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OverviewTabProps } from "./OverviewTab.types";

const RECENT = 5;

/**
 * Earnings → Overview: what you can take out, where the rest of your money is,
 * how this month adds up (sales − fee = net), the way into
 * Performance, and your latest sales. A seller with no sales still sees the
 * balance and tiles at zero, so the screen explains itself.
 */
export function OverviewTab({
  available,
  pending,
  withdrawn,
  month,
  monthLabel,
  paymentUsername,
  canWithdraw,
  sales,
  onWithdraw,
  onLinkPayment,
  onOpenPerformance,
  onSeeAllSales,
  onOpenSale,
  onAddItem,
}: OverviewTabProps) {
  const totals = month?.totals;
  const breakdown: TotalsRow[] = totals
    ? [
        { label: `Item sales · ${formatCount(totals.order_count)} ${totals.order_count === 1 ? "order" : "orders"}`, value: formatRupees(totals.gross) },
        { label: "Thriftverse fee · 5%", value: `− ${formatRupees(totals.fees)}` },
      ]
    : [];

  return (
    <View style={styles.tab}>
      <View style={styles.gutter}>
        <BalanceCard
          label="Available to withdraw"
          amount={formatRupees(available)}
          note={paymentUsername ? `Paid to eSewa · ${paymentUsername}` : "Link eSewa to withdraw"}
          onPressNote={paymentUsername ? undefined : onLinkPayment}
          actionLabel="Withdraw"
          onAction={onWithdraw}
          disabled={!canWithdraw}
          caption={
            paymentUsername && available > 0 && available < MIN_WITHDRAWAL
              ? `You can withdraw from ${formatRupees(MIN_WITHDRAWAL)}.`
              : undefined
          }
        />
      </View>

      <View style={[styles.gutter, styles.tiles]}>
        <MetricTile
          label="This month"
          value={formatRupees(totals?.net ?? 0)}
          hint={totals ? `${formatCount(totals.order_count)} ${totals.order_count === 1 ? "sale" : "sales"}` : undefined}
        />
        <MetricTile label="Pending" value={formatRupees(pending)} tone={pending > 0 ? "warning" : "default"} hint="Until delivered" />
        <MetricTile label="Withdrawn" value={formatRupees(withdrawn)} hint="All time" />
      </View>

      {sales.length === 0 ? (
        <OrdersEmpty
          icon="tag"
          title="Nothing earned yet"
          description="List a piece — when it sells, what you earn shows up here."
          actionLabel="Add item"
          onAction={onAddItem}
        />
      ) : (
        <>
          {totals ? (
            <View style={styles.block}>
              <SectionHeader title="This month" detail={monthLabel} />
              <View style={styles.gutter}>
                <TotalsCard rows={breakdown} totalLabel="Net earned" total={formatRupees(totals.net)} />
                {/* Refunded orders are left out of the sum rather than subtracted from it. */}
                {totals.refunds > 0 ? (
                  // caption = 12/16
                  <Typography variation="caption" style={styles.footnote}>
                    {`${formatRupees(totals.refunds)} refunded this month is not counted above.`}
                  </Typography>
                ) : null}
              </View>
            </View>
          ) : null}

          <CalloutCard
            title="Performance"
            description="Revenue trend, orders and top sellers"
            actionLabel="View"
            onPress={onOpenPerformance}
          />

          <View style={styles.gutter}>
            <ListGroup label="Recent sales" action={<GroupLink label="All" onPress={onSeeAllSales} />}>
              {sales.slice(0, RECENT).map((order) => {
                const row = salesRow(order);
                return (
                  <OrderHistoryRow
                    key={order.id}
                    thumb={orderThumbs(order)[0]}
                    title={orderTitle(order)}
                    meta={row.meta}
                    amount={row.amount}
                    amountTone={row.amountTone}
                    badge={row.badge}
                    onPress={() => onOpenSale(order)}
                  />
                );
              })}
            </ListGroup>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flexGrow: 1, gap: spacing.lg, paddingTop: spacing.md },
  gutter: { paddingHorizontal: spacing.gutter },
  tiles: { flexDirection: "row", gap: spacing.sm },
  block: { gap: 12 },
  footnote: { marginTop: 8, paddingHorizontal: 4, color: colors.inkFaint },
});
