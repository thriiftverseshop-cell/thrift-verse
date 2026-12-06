import { StatusBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { priceDisplay } from "@/lib/product-discount";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ProductHeadlineProps } from "./ProductHeadline.types";

// Scarcity shows once stock is this low — a thrifter's nudge, not noise.
const LOW_STOCK = 3;

/**
 * Status row (AVAILABLE · ONLY 2 LEFT · OPEN TO OFFERS · category), then title
 * and price (with the "was" price and % off when discounted — a Thriftverse
 * offer's price and "15% off" win over the seller's deal). A buyer with an
 * accepted offer sees their price instead, the list price struck through, and
 * how long it lasts.
 */
export function ProductHeadline({
  title,
  price,
  discount,
  sale,
  available,
  stock,
  category,
  openToOffers = false,
  offerPrice,
}: ProductHeadlineProps) {
  const shown = priceDisplay(price, discount, sale);
  return (
    <View>
      <View style={styles.statusRow}>
        <StatusBadge label={available ? "● Available" : "Out of stock"} tone={available ? "success" : "error"} />
        {available && stock > 0 && stock <= LOW_STOCK ? (
          <View style={styles.scarcity}>
            {/* overline = 11/14 caps */}
            <Typography variation="overline" style={styles.scarcityText}>
              {stock === 1 ? "Only 1 left" : `Only ${stock} left`}
            </Typography>
          </View>
        ) : null}
        {openToOffers ? <StatusBadge label="Open to offers" tone="info" /> : null}
        <Typography variation="label" style={styles.category} numberOfLines={1}>
          {category}
        </Typography>
      </View>
      {/* h2 = 20/26 · h1 = 24/30 */}
      <Typography variation="h2" style={styles.title} accessibilityRole="header">
        {title}
      </Typography>
      {offerPrice ? (
        <>
          <View style={styles.priceRow}>
            <Typography variation="h1" style={[styles.price, styles.dealPrice]}>
              {formatRupees(offerPrice.amount)}
            </Typography>
            <Typography variation="body-sm" style={styles.was}>
              {formatRupees(price)}
            </Typography>
          </View>
          {/* label = 13/18 */}
          <Typography variation="label" style={styles.offerNote}>
            {offerPrice.timeLeft ? `Your price · ${offerPrice.timeLeft} left` : "Your price"}
          </Typography>
        </>
      ) : (
        <View style={styles.priceRow}>
          <Typography variation="h1" style={[styles.price, shown.was != null && styles.dealPrice]}>
            {formatRupees(shown.price)}
          </Typography>
          {shown.was != null ? (
            <>
              <Typography variation="body-sm" style={styles.was}>
                {formatRupees(shown.was)}
              </Typography>
              {shown.badge ? <StatusBadge label={shown.badge} tone="deal" style={styles.discount} /> : null}
            </>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  scarcity: { minHeight: 24, justifyContent: "center", paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.tanWash },
  scarcityText: { color: colors.caramel },
  category: { flex: 1, textAlign: "right", fontFamily: fonts.semibold, color: colors.inkFaint },
  title: { marginTop: 12, fontFamily: fonts.extrabold, color: colors.ink },
  priceRow: { marginTop: 2, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 4 },
  price: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  dealPrice: { color: colors.deal },
  was: { color: colors.dealWas, textDecorationLine: "line-through", fontVariant: ["tabular-nums"] },
  discount: { alignSelf: "center" },
  offerNote: { marginTop: 2, fontFamily: fonts.bold, color: colors.deal },
});
