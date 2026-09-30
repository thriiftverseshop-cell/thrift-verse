import { ActiveOrderCard, EmptyState, ListGroup, OrderHistoryRow } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { orderCode } from "@/components/my-orders/orderCardModels";
import { radius, spacing } from "@/constants/tokens";
import { orderThumbs, orderTitle } from "@/lib/my-orders";
import { SELLING_STEPS } from "@/lib/order-progress";
import React from "react";
import { StyleSheet, View } from "react-native";
import { emptyOrdersCopy, finishedGroupLabel, storeOrderCard, storeOrderRow } from "../storeOrderModels";
import type { StoreOrderListProps } from "./StoreOrderList.types";

/**
 * The orders under the chosen filter: each one still in progress as a card
 * with its Sold → Pack → Drop off → Delivered strip and next step (as on My
 * Orders → Selling), then the finished ones as rows.
 */
export function StoreOrderList({ ongoing, finished, filter, hasNoOrders, loading, onOpenOrder, onCallBuyer }: StoreOrderListProps) {
  if (loading) {
    return (
      <View style={styles.skeletons}>
        <SkeletonLoader height={236} borderRadius={radius.card} />
        <SkeletonLoader height={236} borderRadius={radius.card} />
      </View>
    );
  }

  if (ongoing.length === 0 && finished.length === 0) {
    return (
      <View style={styles.empty}>
        <EmptyState icon="bag" {...emptyOrdersCopy(filter, hasNoOrders)} />
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {ongoing.map((order) => {
        const card = storeOrderCard(order);
        const phone = card.buyerPhone;
        return (
          <ActiveOrderCard
            key={order.id}
            code={orderCode(order)}
            badge={card.badge}
            thumbs={orderThumbs(order)}
            title={orderTitle(order)}
            meta={card.meta}
            steps={SELLING_STEPS}
            current={card.current}
            primary={{ label: card.primaryLabel, onPress: () => onOpenOrder(order) }}
            secondary={phone ? { label: "Call buyer", onPress: () => onCallBuyer(phone) } : undefined}
            onPress={() => onOpenOrder(order)}
          />
        );
      })}

      {finished.length > 0 ? (
        <View style={[styles.group, ongoing.length > 0 && styles.groupAfterCards]}>
          <ListGroup label={finishedGroupLabel(filter)}>
            {finished.map((order) => {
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
            })}
          </ListGroup>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  skeletons: { gap: 12, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  empty: { flexGrow: 1, justifyContent: "center", paddingVertical: spacing.xxl },
  list: { gap: 12, paddingTop: spacing.md },
  group: { paddingHorizontal: spacing.gutter },
  groupAfterCards: { marginTop: spacing.sm },
});
