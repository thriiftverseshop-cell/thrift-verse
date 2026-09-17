import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { FactsTableProps } from "./FactsTable.types";

const PER_ROW = 3;

/**
 * Bordered table of short facts, three to a row — CONDITION / SIZE /
 * CATEGORY on the product page. More facts wrap onto further rows.
 */
export function FactsTable({ facts }: FactsTableProps) {
  if (facts.length === 0) return null;
  const rows: (typeof facts)[] = [];
  for (let i = 0; i < facts.length; i += PER_ROW) rows.push(facts.slice(i, i + PER_ROW));

  return (
    <View style={styles.table}>
      {rows.map((row, r) => (
        <View key={r} style={[styles.row, r > 0 && styles.rowDivider]}>
          {Array.from({ length: PER_ROW }, (_, c) => {
            const fact = row[c];
            return (
              <View key={c} style={[styles.cell, c > 0 && styles.cellDivider]} accessible={!!fact} accessibilityLabel={fact ? `${fact.label}: ${fact.value}` : undefined}>
                {fact ? (
                  <>
                    {/* overline = 11/14 caps · h5 = 15/21 */}
                    <Typography variation="overline" style={styles.label} numberOfLines={1}>
                      {fact.label}
                    </Typography>
                    <Typography variation="h5" style={styles.value} numberOfLines={2}>
                      {fact.value}
                    </Typography>
                  </>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
    overflow: "hidden",
  },
  row: { flexDirection: "row" },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  cell: { flex: 1, gap: 4, paddingHorizontal: 14, paddingVertical: 13 },
  cellDivider: { borderLeftWidth: 1, borderLeftColor: colors.line },
  label: { color: colors.inkFaint },
  value: { fontFamily: fonts.bold, color: colors.ink },
});
