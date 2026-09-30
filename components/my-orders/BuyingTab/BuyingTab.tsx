import { ActiveOrderCard, ListGroup, OrderHistoryRow } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { orderThumbs, orderTitle } from "@/lib/my-orders";
import { BUYING_STEPS } from "@/lib/order-progress";
import React from "react";
import { StyleSheet, View } from "react-native";
import { buyingCard, buyingHistory, orderCode } from "../orderCardModels";
import { OrdersEmpty } from "../OrdersEmpty";
import type { BuyingTabProps } from "./BuyingTab.types";

/**
 * My Orders → Buying (Flow 01 G): orders on their way as cards with the
 * Placed → Packed → Shipped → Delivered strip, then past orders.
 */
export function BuyingTab({ ongoing, past, onOpenOrder, onHelp, onExplore }: BuyingTabProps) {
  if (ongoing.length === 0 && past.length === 0) {
    return (
      <OrdersEmpty
        icon="bag"
        title="No orders yet"
        description="When you buy a piece, you can follow it here from placed to delivered."
        actionLabel="Explore finds"
        onAction={onExplore}
      />
    );
  }

  return (
    <View style={styles.list}>
      {ongoing.map((order) => {
        const card = buyingCard(order);
        return (
          <ActiveOrderCard
            key={order.id}
            code={orderCode(order)}
            badge={card.badge}
            thumbs={orderThumbs(order)}
            title={orderTitle(order)}
            meta={card.meta}
            steps={BUYING_STEPS}
            current={card.current}
            primary={{ label: card.primaryLabel, onPress: () => onOpenOrder(order) }}
            secondary={{ label: "Help", onPress: onHelp }}
            onPress={() => onOpenOrder(order)}
          />
        );
      })}

      <ListGroup label="Past orders" style={ongoing.length > 0 ? styles.history : undefined}>
        {past.map((order) => {
          const row = buyingHistory(order);
          return (
            <OrderHistoryRow
              key={order.id}
              thumb={orderThumbs(order)[0]}
              title={orderTitle(order)}
              meta={row.meta}
              amount={row.amount}
              badge={row.badge}
              onPress={() => onOpenOrder(order)}
            />
          );
        })}
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, paddingTop: spacing.md },
  history: { marginTop: spacing.md },
});
