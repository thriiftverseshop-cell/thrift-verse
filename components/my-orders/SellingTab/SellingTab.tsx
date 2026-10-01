import {
  ActiveOrderCard,
  EarningsCard,
  GroupLink,
  ListGroup,
  OrderHistoryRow,
} from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { orderThumbs, orderTitle } from "@/lib/my-orders";
import { SELLING_STEPS } from "@/lib/order-progress";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { orderCode, sellingCard, sellingHistory } from "../orderCardModels";
import { OrdersEmpty } from "../OrdersEmpty";
import type { SellingTabProps } from "./SellingTab.types";

/**
 * My Orders → Selling (Flow 01 G2): your earnings up top, then each sold item
 * with its ship-by badge, the Sold → Pack → Drop off → Delivered strip and the
 * next action, then completed sales with what you earned, and the "Open a
 * Store" nudge.
 */
export function SellingTab({
  ongoing,
  past,
  onOpenSale,
  onCallBuyer,
  onAddItem,
  onStartStore,
  earnings,
  onOpenEarnings,
}: SellingTabProps) {
  if (ongoing.length === 0 && past.length === 0) {
    return (
      <OrdersEmpty
        icon="tag"
        title="No sales yet"
        description="When someone buys your piece, you'll pack it and hand it to the courier from here."
        actionLabel="Add item"
        onAction={onAddItem}
      />
    );
  }

  return (
    <View style={styles.list}>
      <EarningsCard
        available={earnings.available}
        pending={earnings.pending}
        onPress={onOpenEarnings}
      />

      {ongoing.map((order) => {
        const card = sellingCard(order);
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
            primary={{
              label: card.primaryLabel,
              onPress: () => onOpenSale(order),
            }}
            secondary={
              phone
                ? { label: "Call buyer", onPress: () => onCallBuyer(phone) }
                : undefined
            }
            onPress={() => onOpenSale(order)}
          />
        );
      })}

      <ListGroup
        label="Completed"
        style={
          (ongoing.length > 0 ? styles.history : undefined,
          { marginHorizontal: spacing.md })
        }
        action={<GroupLink label="Earnings" onPress={onOpenEarnings} />}
      >
        {past.map((order) => {
          const row = sellingHistory(order);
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

      <Pressable
        onPress={onStartStore}
        hitSlop={8}
        accessibilityRole="button"
        style={styles.storeLine}
      >
        {/* body-sm = 15/21 */}
        <Typography variation="body-sm" style={styles.storeText}>
          Selling a lot?{" "}
          <Typography variation="body-sm" style={styles.storeLink}>
            Open a Store →
          </Typography>
        </Typography>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, paddingTop: spacing.md },
  history: { marginTop: spacing.md },
  storeLine: { alignSelf: "center", paddingVertical: spacing.md },
  storeText: { color: colors.inkSoft, textAlign: "center" },
  storeLink: { fontFamily: fonts.bold, color: colors.caramel },
});
