import { InfoCard, LineItemRow, TotalsCard, type TotalsRow } from "@/components/_atomic/molecules";
import { colors, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { StyleSheet, View } from "react-native";
import { OfferCodeTicket } from "../OfferCodeTicket";
import type { ReviewSummaryProps } from "./ReviewSummary.types";

const DELIVERY_LABEL = { home: "Home delivery", branch: "Branch pickup" } as const;
const PAYMENT_LABEL = { cod: "Cash on delivery", esewa: "eSewa", fonepay: "FonePay", thriftcoin: "Thrift Coins" } as const;
const PAYMENT_NOTE = { cod: "Pay when it arrives", esewa: "Redirects to the app", fonepay: "Redirects to the app", thriftcoin: "" } as const;

/**
 * Checkout step 3 body (Flow 03 D): who it's going to (Edit jumps back),
 * delivery and payment tiles, the offer ticket, the totals, and the item.
 * An accepted offer replaces the subtotal line and takes the ticket's place.
 * A Thriftverse offer is its own discount line (coin payments get it too).
 */
export function ReviewSummary({ values, totals, item, offer, priceOffer, onEditShipping }: ReviewSummaryProps) {
  const shipping = values.shipping as keyof typeof DELIVERY_LABEL;
  const payment = values.payment as keyof typeof PAYMENT_LABEL;
  const coins = payment === "thriftcoin";
  const deliveryFree = totals.deliveryDiscount > 0;

  const rows: TotalsRow[] = [
    priceOffer
      ? {
          label: "Your offer price",
          value: formatRupees(totals.subtotal),
          tone: "success",
          struck: priceOffer.listPrice > priceOffer.unitPrice ? formatRupees(priceOffer.listPrice) : undefined,
        }
      : { label: `Subtotal · ${item.quantity} × ${formatRupees(item.unitPrice)}`, value: formatRupees(totals.subtotal) },
  ];
  if (totals.discount > 0 && offer.applied) {
    rows.push({ label: `Discount · ${offer.applied.code}`, value: `− ${formatRupees(totals.discount)}`, tone: "success" });
  }
  if (totals.platformOfferDiscount > 0) {
    const badge = totals.platformOffer ? ` · ${totals.platformOffer.badge}` : "";
    rows.push({ label: `Thriftverse offer${badge}`, value: `− ${formatRupees(totals.platformOfferDiscount)}`, tone: "success" });
  }
  rows.push(
    deliveryFree
      ? { label: "Delivery", value: "FREE", tone: "success", struck: formatRupees(totals.deliveryDiscount) }
      : { label: "Delivery", value: formatRupees(totals.shippingFee) },
  );
  if (coins) rows.push({ label: "Paid with Thrift Coins", value: `${totals.coinCost.toLocaleString()} coins` });

  return (
    <View style={styles.stack}>
      <InfoCard
        label="Shipping to"
        actionLabel="Edit"
        onAction={onEditShipping}
        title={`${values.buyerName} · ${values.buyerPhone}`}
        lines={[[values.street, values.city, values.district].filter(Boolean).join(", ")]}
      />
      <View style={styles.tiles}>
        <InfoCard
          style={styles.tile}
          label="Delivery"
          title={DELIVERY_LABEL[shipping] ?? "—"}
          lines={[deliveryFree ? "Free · 2–3 days" : `+ ${formatRupees(totals.shippingFee)} · 2–3 days`]}
        />
        <InfoCard
          style={styles.tile}
          label="Payment"
          title={PAYMENT_LABEL[payment] ?? "—"}
          lines={[coins ? `${totals.coinCost.toLocaleString()} coins` : (PAYMENT_NOTE[payment] ?? "")]}
        />
      </View>
      {coins || priceOffer ? null : <OfferCodeTicket {...offer} />}
      <TotalsCard
        rows={rows}
        note={deliveryFree ? `Delivery covered by Thriftverse — you save ${formatRupees(totals.deliveryDiscount)}` : undefined}
        totalLabel="Total"
        total={formatRupees(totals.total)}
      />
      <View style={styles.itemCard}>
        <LineItemRow thumb={item.thumb} title={item.title} meta={item.meta} amount={formatRupees(totals.subtotal)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1 },
  itemCard: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white, marginBottom: spacing.xs },
});
