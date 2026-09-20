import { EmptyState, GroupLink, ListGroup, OrderHistoryRow } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius, spacing } from "@/constants/tokens";
import { orderThumbs, orderTitle } from "@/lib/my-orders";
import React from "react";
import { StyleSheet, View } from "react-native";
import { storeOrderRow } from "@/components/store-orders/storeOrderModels";
import type { RecentOrdersSectionProps } from "./RecentOrdersSection.types";

/** The latest orders as history rows — status, when, who and what the store nets — with the way to all of them. */
export function RecentOrdersSection({ orders, loading, onOpenOrder, onViewAll }: RecentOrdersSectionProps) {
  if (loading) {
    return (
      <View style={styles.wrap}>
        <SkeletonLoader height={216} borderRadius={radius.card} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <ListGroup label="Recent orders" action={orders.length > 0 ? <GroupLink label="View all" onPress={onViewAll} /> : undefined}>
        {orders.length === 0 ? (
          <View style={styles.empty}>
            <EmptyState icon="bag" title="No orders yet" description="Orders show up here the moment someone buys." />
          </View>
        ) : (
          orders.map((order) => {
            const row = storeOrderRow(order);
            return (
              <OrderHistoryRow
                key={order.id}
                thumb={orderThumbs(order)[0]}
                title={orderTitle(order)}
                meta={row.meta}
                amount={row.amount}
                amountTone={row.amountTone}
                badge={row.badge}
                onPress={() => onOpenOrder(order)}
              />
            );
          })
        )}
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: spacing.lg, paddingHorizontal: spacing.gutter },
  empty: { paddingVertical: spacing.lg },
});
