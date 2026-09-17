import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { TotalsCardProps } from "./TotalsCard.types";

/**
 * Money breakdown: label / amount rows, then a ruled total. Discounts read in
 * green; a waived fee can show its struck-through list price.
 */
export function TotalsCard({ rows, totalLabel, total, note }: TotalsCardProps) {
  return (
    <View style={styles.card}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          {/* body-sm = 15/21 */}
          <Typography variation="body-sm" style={styles.label} numberOfLines={1}>
            {row.label}
          </Typography>
          <View style={styles.values}>
            {row.struck ? (
              <Typography variation="body-sm" style={styles.struck}>
                {row.struck}
              </Typography>
            ) : null}
            <Typography variation="body-sm" style={[styles.value, row.tone === "success" && styles.success]}>
              {row.value}
            </Typography>
          </View>
        </View>
      ))}
      {note ? (
        <Typography variation="caption" style={styles.note}>
          {note}
        </Typography>
      ) : null}
      <View style={[styles.row, styles.totalRow]}>
        {/* h4 = 16/22 */}
        <Typography variation="h4" style={styles.total}>
          {totalLabel}
        </Typography>
        <Typography variation="h4" style={styles.total}>
          {total}
        </Typography>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  label: { flexShrink: 1, color: colors.inkSoft },
  values: { flexDirection: "row", alignItems: "center", gap: 6 },
  struck: { color: colors.inkFaint, textDecorationLine: "line-through" },
  value: { fontFamily: fonts.semibold, color: colors.ink, fontVariant: ["tabular-nums"] },
  success: { fontFamily: fonts.bold, color: colors.success },
  note: { color: colors.success },
  totalRow: { marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  total: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
});
