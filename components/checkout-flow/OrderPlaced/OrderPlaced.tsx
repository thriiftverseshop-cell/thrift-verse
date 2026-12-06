import { SuccessMark } from "@/components/_atomic/atoms";
import { CoinNote, LineItemRow, OutlinePillButton, TotalsCard, type TotalsRow } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { getProductImageUrl } from "@/lib/storage-helpers";
import React from "react";
import { Pressable, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { OrderPlacedProps } from "./OrderPlaced.types";

/**
 * Receipt, celebration mode (Flow 03 F): the tick, the order line, coins
 * coming on delivery, what was bought and paid, then Download / Share and
 * Back to Home. No Cancel here — that lives in My Orders.
 */
export function OrderPlaced({ order, subtitle, coinsOnDelivery, busy, onDownload, onShare, onHome, onTrack }: OrderPlacedProps) {
  const insets = useSafeAreaInsets();
  const { payment, shipping } = order;
  const handle = order.seller?.storeUsername;
  // mapOrderResponse already gives each item its line total; a single-product order only has the subtotal.
  const items =
    order.items.length > 0
      ? order.items.map((item) => ({ ...item, lineTotal: item.price }))
      : [{ id: order.product.id, title: order.product.title, image: order.product.image, quantity: order.quantity, lineTotal: payment.subtotal }];

  const rows: TotalsRow[] = [];
  if (payment.offerDiscountAmount > 0) {
    rows.push({ label: `Discount${payment.offerCode ? ` · ${payment.offerCode}` : ""}`, value: `− ${formatRupees(payment.offerDiscountAmount)}`, tone: "success" });
  }
  if ((payment.platformOfferDiscount ?? 0) > 0) {
    rows.push({ label: "Thriftverse offer", value: `− ${formatRupees(payment.platformOfferDiscount ?? 0)}`, tone: "success" });
  }
  const deliveryLabel = `Delivery · ${shipping.method === "branch" ? "branch pickup" : "home"}, NCM`;
  rows.push(
    shipping.deliveryDiscount > 0
      ? { label: deliveryLabel, value: "FREE", tone: "success", struck: formatRupees(shipping.deliveryDiscount) }
      : { label: deliveryLabel, value: formatRupees(shipping.fee) },
  );
  const cod = /cod|cash/i.test(payment.method || "") && !order.paidWithThriftcoin;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <SuccessMark />
          {/* h1 = 24/30 · label = 13/18 */}
          <Typography variation="h1" style={styles.title} accessibilityRole="header">
            Order placed!
          </Typography>
          <Typography variation="label" style={styles.subtitle}>
            {subtitle}
          </Typography>
          {coinsOnDelivery > 0 ? <CoinNote align="center" text={`+${coinsOnDelivery} Thrift Coins when it's delivered`} /> : null}
        </View>

        <View style={styles.card}>
          {items.map((item) => (
            <LineItemRow
              key={item.id}
              thumb={item.image ? getProductImageUrl(item.image) : undefined}
              title={item.title}
              meta={[`Qty ${item.quantity}`, handle ? `@${handle}` : null].filter(Boolean).join(" · ")}
              amount={formatRupees(item.lineTotal)}
            />
          ))}
        </View>

        <TotalsCard
          rows={order.paidWithThriftcoin ? [...rows, { label: "Paid with Thrift Coins", value: `${order.thriftcoinSpent.toLocaleString()} coins` }] : rows}
          totalLabel={cod ? "To pay on delivery" : "Paid"}
          total={formatRupees(payment.total)}
        />

        <View style={styles.halves}>
          <OutlinePillButton label={busy === "download" ? "Saving…" : "Download"} onPress={onDownload} style={styles.half} />
          <OutlinePillButton label={busy === "share" ? "Preparing…" : "Share"} icon="share" onPress={onShare} style={styles.half} />
        </View>
        <Button label="Back to Home" onPress={onHome} noShadow />
        {onTrack ? (
          <Pressable onPress={onTrack} hitSlop={8} accessibilityRole="link" style={styles.track}>
            <Typography variation="label" style={styles.trackText}>
              Track it in My Orders →
            </Typography>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { gap: 14, paddingTop: spacing.xxl, paddingHorizontal: spacing.gutter },
  hero: { alignItems: "center", gap: 6, paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  title: { marginTop: 22, fontFamily: fonts.extrabold, color: colors.ink },
  subtitle: { textAlign: "center", fontFamily: fonts.medium, color: colors.inkFaint, marginBottom: 6 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white },
  halves: { flexDirection: "row", gap: 10, marginTop: spacing.xs },
  half: { flex: 1 },
  track: { alignSelf: "center", paddingVertical: spacing.xs },
  trackText: { fontFamily: fonts.bold, color: colors.caramel },
});
