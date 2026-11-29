import { LineIcon } from "@/components/_atomic/atoms";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BuyDockBarProps } from "./BuyDockBar.types";

/**
 * Docked buy bar: "2 × Rs 1,500 / Rs 3,000" mirroring the quantity live, and
 * Buy now. Out of stock keeps the same bar with a disabled button, so the
 * layout never jumps.
 *
 * On a listing open to offers it also carries the buyer's negotiation: a
 * "Make an offer" button beside Buy now, a line that opens the offer while
 * it's pending, and — once accepted — their price (list price struck through)
 * with the time left to buy.
 */
export function BuyDockBar({ unitPrice, quantity, available, freeDelivery, onBuy, offer }: BuyDockBarProps) {
  const insets = useSafeAreaInsets();
  const accepted = offer?.accepted;
  const pending = offer?.pending;
  const caption = accepted
    ? `Your price${accepted.timeLeft ? ` · ${accepted.timeLeft} left` : ""}`
    : quantity > 1
      ? `${quantity} × ${formatRupees(unitPrice)}`
      : "Total";
  const buy = (tight?: boolean) => (
    <Button
      label={available ? "Buy now" : "Out of stock"}
      onPress={onBuy}
      disabled={!available}
      style={tight ? styles.tight : undefined}
      noShadow
    />
  );

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      {freeDelivery ? (
        <Typography variation="caption" style={styles.free}>
          Free delivery on this order
        </Typography>
      ) : null}
      {pending ? (
        <Pressable onPress={pending.onPress} accessibilityRole="button" accessibilityLabel={`${pending.label}. Open offer`}>
          {({ pressed }) => (
            <View style={[styles.pending, pending.yourTurn && styles.pendingTurn, pressed && styles.pendingPressed]}>
              <LineIcon name="tag" size={iconSizes.sm} color={pending.yourTurn ? colors.warningText : colors.inkSoft} />
              {/* body-sm = 14/20 */}
              <Typography
                variation="body-sm"
                style={[styles.pendingText, pending.yourTurn && styles.pendingTextTurn]}
                numberOfLines={1}
              >
                {pending.label}
              </Typography>
              <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.inkFaint} strokeWidth={2} />
            </View>
          )}
        </Pressable>
      ) : null}
      <View style={styles.row}>
        <View style={styles.total}>
          {/* caption = 12/16 · h2 = 20/26 */}
          <Typography variation="caption" style={[styles.caption, accepted && styles.dealCaption]}>
            {caption}
          </Typography>
          <View style={styles.amountRow}>
            <Typography variation="h2" style={[styles.amount, accepted && styles.dealAmount]}>
              {formatRupees(unitPrice * quantity)}
            </Typography>
            {accepted ? (
              <Typography variation="body-sm" style={styles.was}>
                {formatRupees(accepted.listPrice)}
              </Typography>
            ) : null}
          </View>
        </View>
        {offer?.onMakeOffer ? null : <View style={styles.action}>{buy()}</View>}
      </View>
      {offer?.onMakeOffer ? (
        <View style={styles.buttons}>
          <View style={styles.button}>
            <Button
              label="Make an offer"
              variant="secondary"
              onPress={offer.onMakeOffer}
              disabled={!available}
              style={styles.tight}
              noShadow
            />
          </View>
          <View style={styles.button}>{buy(true)}</View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    gap: 6,
    paddingTop: 12,
    paddingHorizontal: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  free: { fontFamily: fonts.bold, color: colors.success },
  pending: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    marginBottom: 4,
    paddingHorizontal: 14,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  pendingTurn: { backgroundColor: colors.warningSurface },
  pendingPressed: { opacity: 0.8 },
  pendingText: { flex: 1, fontFamily: fonts.semibold, color: colors.inkSoft },
  pendingTextTurn: { color: colors.warningText },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  total: { flex: 1 },
  caption: { color: colors.inkFaint },
  dealCaption: { fontFamily: fonts.bold, color: colors.deal },
  amountRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  amount: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  dealAmount: { color: colors.deal },
  was: { color: colors.dealWas, textDecorationLine: "line-through", fontVariant: ["tabular-nums"] },
  action: { flex: 1.2 },
  buttons: { flexDirection: "row", gap: spacing.sm, marginTop: 6 },
  button: { flex: 1 },
  // Two buttons share the width; the default 24pt sides clip "Make an offer" on small phones.
  tight: { paddingHorizontal: 12 },
});
