import { ListGroup, MetricTile, OrderHistoryRow } from "@/components/_atomic/molecules";
import { OrdersEmpty } from "@/components/my-orders/OrdersEmpty";
import { salesRow } from "@/components/my-orders/orderCardModels";
import { spacing } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import { orderThumbs, orderTitle, type MyOrder } from "@/lib/my-orders";
import { orderStage } from "@/lib/order-progress";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { SalesTabProps } from "./SalesTab.types";

/**
 * Earnings → Sales: every piece you've sold as a money row — what it netted,
 * how it was paid, the fee that came off and where it stands. Packing and
 * shipping stay in My Orders; tapping a row opens the same order screen.
 */
export function SalesTab({ ongoing, past, onOpenSale, onAddItem }: SalesTabProps) {
  if (ongoing.length === 0 && past.length === 0) {
    return (
      <OrdersEmpty
        icon="tag"
        title="No sales yet"
        description="When someone buys your piece, it shows up here with what you earned."
        actionLabel="Add item"
        onAction={onAddItem}
      />
    );
  }

  const delivered = past.filter((order) => orderStage(order) === "delivered");
  const earned = delivered.reduce((sum, order) => sum + Number(order.sellers_earning || 0), 0);
  const onTheWay = ongoing.reduce((sum, order) => sum + Number(order.sellers_earning || 0), 0);

  const rows = (orders: MyOrder[]) =>
    orders.map((order) => {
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
    });

  return (
    <View style={styles.tab}>
      <View style={styles.tiles}>
        <MetricTile label="Sold" value={formatCount(delivered.length)} hint="Delivered" />
        <MetricTile label="Earned" value={formatRupees(earned)} tone="success" hint="After fees" />
        <MetricTile label="On the way" value={formatRupees(onTheWay)} hint={`${formatCount(ongoing.length)} in progress`} />
      </View>

      <ListGroup label="In progress">{rows(ongoing)}</ListGroup>
      <ListGroup label="Completed">{rows(past)}</ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flexGrow: 1, gap: spacing.lg, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  tiles: { flexDirection: "row", gap: spacing.sm },
});
