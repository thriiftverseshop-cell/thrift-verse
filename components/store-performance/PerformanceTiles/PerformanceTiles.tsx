import { MetricTile } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PerformanceTilesProps } from "./PerformanceTiles.types";

/** The trend in words and colour: "+12%" green, "-8%" red, level or unknown in ink. */
function trendOf(delta: number | null): { value: string; tone: "default" | "success" | "error" } {
  if (delta === null) return { value: "—", tone: "default" };
  if (delta > 0) return { value: `+${delta}%`, tone: "success" };
  if (delta < 0) return { value: `${delta}%`, tone: "error" };
  return { value: "0%", tone: "default" };
}

/**
 * Store Performance's 2×2 numbers under the revenue hero: orders, average
 * order, pieces sold and the trend against the period before.
 */
export function PerformanceTiles({ orderCount, aov, itemsSold, delta }: PerformanceTilesProps) {
  const trend = trendOf(delta);
  return (
    <View style={styles.grid}>
      <View style={styles.row}>
        <MetricTile label="Orders" value={formatCount(orderCount)} hint="In period" />
        <MetricTile label="Avg. order" value={formatRupees(Math.round(aov))} hint="Per order" />
      </View>
      <View style={styles.row}>
        <MetricTile label="Items sold" value={formatCount(itemsSold)} hint="Pieces" />
        <MetricTile
          label="Trend"
          value={trend.value}
          tone={trend.tone}
          hint={delta === null ? "Nothing to compare" : "vs last period"}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: "row", gap: spacing.sm },
});
