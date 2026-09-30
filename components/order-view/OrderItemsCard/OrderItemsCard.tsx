import { LineItemRow } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { getProductImageUrl } from "@/lib/storage-helpers";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OrderItemsCardProps } from "./OrderItemsCard.types";

/** What was bought — one row per item (mapOrderResponse gives each item its line total). */
export function OrderItemsCard({ order }: OrderItemsCardProps) {
  const rows =
    order.items.length > 0
      ? order.items
      : [{ id: order.product.id, title: order.product.title, image: order.product.image, price: order.payment.subtotal, quantity: order.quantity }];

  return (
    <View style={styles.card}>
      {/* overline = 11/14 caps */}
      <Typography variation="overline" style={styles.label}>
        {rows.length > 1 ? `${rows.length} items` : "Item"}
      </Typography>
      {rows.map((item, i) => (
        <View key={`${item.id}-${i}`} style={i > 0 && styles.divider}>
          <LineItemRow
            thumb={item.image ? getProductImageUrl(item.image) : undefined}
            title={item.title}
            meta={`Qty ${item.quantity}`}
            amount={formatRupees(item.price)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white },
  label: { color: colors.inkFaint, paddingHorizontal: 16 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
});
