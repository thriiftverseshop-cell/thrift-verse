import { StatusBadge } from "@/components/_atomic/atoms";
import { TrendChart } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, radius } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { RevenueHeroProps } from "./RevenueHero.types";

/**
 * The top of Performance: net revenue for the period, how it compares with the
 * period before, and the daily trend. The direction is in the words ("Up 12%"),
 * not just the colour.
 */
export function RevenueHero({ periodLabel, net, orderCount, delta, previousLabel, chart }: RevenueHeroProps) {
  const change =
    delta === null
      ? { label: "No earlier sales to compare", tone: "neutral" as const }
      : delta === 0
        ? { label: `Level ${previousLabel}`, tone: "neutral" as const }
        : { label: `${delta > 0 ? "Up" : "Down"} ${Math.abs(delta)}% ${previousLabel}`, tone: delta > 0 ? ("success" as const) : ("error" as const) };

  return (
    <View style={styles.card}>
      {/* overline = 11/14 caps · display = 36/42 */}
      <Typography variation="overline" style={styles.label}>
        {`Net revenue · ${periodLabel}`}
      </Typography>
      <Typography variation="display" style={styles.amount} numberOfLines={1} adjustsFontSizeToFit selectable>
        {formatRupees(Math.round(net))}
      </Typography>
      <StatusBadge label={change.label} tone={change.tone} style={styles.badge} />

      {chart.kind === "none" ? null : (
        <View style={styles.chart}>
          <TrendChart
            kind={chart.kind}
            values={chart.values}
            labels={chart.labels}
            highlightIndex={chart.highlightIndex}
            accessibilityLabel={`Net revenue by day, ${periodLabel}. ${formatRupees(Math.round(net))} in total.`}
          />
        </View>
      )}

      {/* caption = 12/16 */}
      <Typography variation="caption" style={styles.foot}>
        {`After Thriftverse fees · ${formatCount(orderCount)} ${orderCount === 1 ? "order" : "orders"}`}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  label: { color: colors.inkFaint },
  amount: { marginTop: 4, color: colors.ink, fontVariant: ["tabular-nums"] },
  badge: { alignSelf: "flex-start", marginTop: 6 },
  chart: { marginTop: 18 },
  foot: { marginTop: 14, color: colors.inkFaint },
});
