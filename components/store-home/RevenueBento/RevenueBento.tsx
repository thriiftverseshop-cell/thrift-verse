import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { RevenueBentoProps, TileProps } from "./RevenueBento.types";

const rupees = (value: number) => formatRupees(Math.floor(value));

/** A quiet white tile: one label, one number, one line of why. */
function Tile({ icon, label, value, note, noteTone, onPress, accessibilityLabel }: TileProps) {
  return (
    <Pressable
      style={styles.slot}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {({ pressed }) => (
        <View style={[styles.tile, pressed && styles.pressed]}>
          {icon ? (
            <View style={styles.disc}>
              <LineIcon name={icon} size={iconSizes.sm} color={colors.caramel} strokeWidth={2} />
            </View>
          ) : null}
          {/* overline = 11/14 caps · h3 = 17/24 · caption = 12/16 */}
          <Typography variation="overline" style={styles.label} numberOfLines={1}>
            {label}
          </Typography>
          <Typography variation="h3" style={styles.value} numberOfLines={1}>
            {value}
          </Typography>
          <Typography
            variation="caption"
            style={[styles.note, noteTone === "action" && styles.noteAction, noteTone === "up" && styles.noteUp]}
            numberOfLines={1}
          >
            {note}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

/**
 * The store's money, laid out by how much it matters: one tall ink tile for
 * the balance that can be withdrawn today, two quiet ones beside it for money
 * still in transit and orders still to ship, and a wide one underneath for the
 * week's trend.
 *
 * The ink tile is the one dark moment on the seller side — it is the number
 * the owner opened the app for, and the Withdraw button lives inside it rather
 * than somewhere else on the screen.
 */
export function RevenueBento({
  confirmed,
  pending,
  toShip,
  oldestWait,
  weekTotal,
  weekDelta,
  onOpenEarnings,
  onOpenOrders,
  onOpenPerformance,
}: RevenueBentoProps) {
  const delta =
    weekDelta === null ? "No last week to compare" : weekDelta >= 0 ? `↑ ${Math.round(weekDelta)}% vs last week` : `↓ ${Math.abs(Math.round(weekDelta))}% vs last week`;

  return (
    <View style={styles.bento}>
      <View style={styles.topRow}>
        <Pressable
          style={styles.slot}
          onPress={onOpenEarnings}
          accessibilityRole="button"
          accessibilityLabel={`Confirmed, ${rupees(confirmed)} ready to withdraw. Opens Earnings.`}
        >
          {({ pressed }) => (
            <LinearGradient
              colors={[colors.inkLift, colors.ink]}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={[styles.tile, styles.hero, pressed && styles.pressed]}
            >
              <View style={styles.heroRing} />
              <Typography variation="overline" style={styles.heroLabel} numberOfLines={1}>
                Confirmed
              </Typography>
              {/* h1 = 24/30 */}
              <Typography variation="h1" style={styles.heroValue} numberOfLines={1}>
                {rupees(confirmed)}
              </Typography>
              <Typography variation="caption" style={styles.heroNote} numberOfLines={1}>
                Ready to withdraw
              </Typography>

              <View style={styles.withdraw}>
                <LineIcon name="wallet" size={iconSizes.sm} color={colors.ink} strokeWidth={2.2} />
                {/* button = 15/20 bold */}
                <Typography variation="button" style={styles.withdrawLabel}>
                  Withdraw
                </Typography>
              </View>
            </LinearGradient>
          )}
        </Pressable>

        <View style={styles.stack}>
          <Tile
            icon="clock"
            label="Pending"
            value={rupees(pending)}
            note="Clears on delivery"
            onPress={onOpenEarnings}
            accessibilityLabel={`Pending, ${rupees(pending)}, clears on delivery. Opens Earnings.`}
          />
          <Tile
            label="To ship"
            value={String(toShip)}
            note={oldestWait ? `Oldest ${oldestWait} · Ship ›` : "Nothing waiting"}
            noteTone={oldestWait ? "action" : undefined}
            onPress={onOpenOrders}
            accessibilityLabel={
              toShip === 0 ? "Nothing to ship. Opens Orders." : `${toShip} to ship, oldest waiting ${oldestWait}. Opens Orders.`
            }
          />
        </View>
      </View>

      <Tile
        icon="chart"
        label="This week"
        value={rupees(weekTotal)}
        note={delta}
        noteTone={weekDelta !== null && weekDelta > 0 ? "up" : undefined}
        onPress={onOpenPerformance}
        accessibilityLabel={`This week, ${rupees(weekTotal)}. ${delta}. Opens Performance.`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bento: { gap: 10, marginTop: 12, paddingHorizontal: spacing.gutter },
  topRow: { flexDirection: "row", gap: 10 },
  stack: { flex: 1, gap: 10 },
  slot: { flex: 1 },
  tile: {
    flex: 1,
    padding: 14,
    gap: 2,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  pressed: { opacity: 0.9 },
  disc: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.tanWash,
  },
  label: { color: colors.inkFaint },
  value: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  note: { color: colors.inkFaint },
  noteAction: { color: colors.caramel, fontFamily: fonts.bold },
  noteUp: { color: colors.success, fontFamily: fonts.bold },

  // The one dark tile: same dashed-ring motif as the profile cover.
  hero: { borderColor: colors.ink, overflow: "hidden", justifyContent: "flex-start" },
  heroRing: {
    position: "absolute",
    top: -42,
    right: -42,
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: alpha(colors.amber, 0.5),
  },
  heroLabel: { color: alpha(colors.white, 0.55) },
  heroValue: { marginTop: 4, fontFamily: fonts.extrabold, color: colors.white, fontVariant: ["tabular-nums"] },
  heroNote: { color: alpha(colors.white, 0.5) },
  // Amber on ink, ink glyph on amber — the one CTA inside the dark tile.
  withdraw: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: controlHeights.addBar,
    marginTop: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.amber,
  },
  withdrawLabel: { color: colors.ink },
});
