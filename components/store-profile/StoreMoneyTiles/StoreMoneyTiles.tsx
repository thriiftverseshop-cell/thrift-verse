import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { MoneyTileProps, StoreMoneyTilesProps } from "./StoreMoneyTiles.types";

const DISC = 26;

/**
 * One number and where it leads. Styling lives on the inner View: NativeWind
 * drops a Pressable style function.
 */
function MoneyTile({ icon, label, value, valueTone, action, onPress }: MoneyTileProps) {
  return (
    <Pressable
      style={styles.slot}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}. ${action}`}
    >
      {({ pressed }) => (
        <View style={[styles.tile, pressed && styles.pressed]}>
          <View style={styles.disc}>
            <LineIcon name={icon} size={iconSizes.sm} color={colors.caramel} strokeWidth={2} />
          </View>
          {/* overline = 11/14 caps · h4 = 16/22 · caption = 12/16 */}
          <Typography variation="overline" style={styles.label} numberOfLines={1}>
            {label}
          </Typography>
          <Typography variation="h4" style={[styles.value, valueTone === "up" && styles.valueUp]} numberOfLines={1}>
            {value}
          </Typography>
          <Typography variation="caption" style={styles.action} numberOfLines={1}>
            {action} ›
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

/** Signed percent, or a dash while there is nothing to compare against. */
function deltaLabel(delta: number | null): { text: string; tone: "up" | "flat" } {
  if (delta === null) return { text: "—", tone: "flat" };
  const rounded = Math.round(delta);
  if (rounded > 0) return { text: `↑ ${rounded}%`, tone: "up" };
  return { text: rounded === 0 ? "Level" : `↓ ${Math.abs(rounded)}%`, tone: "flat" };
}

/**
 * The two money answers a seller wants from their own profile: what can be
 * withdrawn now, and whether this week beat the last one. Each is a doorway —
 * Earnings, and Performance — so Profile itself carries no tables.
 */
export function StoreMoneyTiles({ balance, weekDelta, onOpenEarnings, onOpenPerformance }: StoreMoneyTilesProps) {
  const delta = deltaLabel(weekDelta);

  return (
    <View style={styles.row}>
      <MoneyTile
        icon="wallet"
        label="Earnings"
        value={formatRupees(Math.floor(balance))}
        action="Withdraw"
        onPress={onOpenEarnings}
      />
      <MoneyTile
        icon="chart"
        label="This week"
        value={delta.text}
        valueTone={delta.tone}
        action="Performance"
        onPress={onOpenPerformance}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10, paddingTop: 14, paddingHorizontal: spacing.gutter },
  slot: { flex: 1 },
  tile: {
    padding: 14,
    gap: 2,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  disc: {
    position: "absolute",
    top: 10,
    right: 10,
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.tanWash,
  },
  label: { color: colors.inkFaint },
  value: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  valueUp: { color: colors.success },
  action: { color: colors.caramel, fontFamily: fonts.bold },
});
