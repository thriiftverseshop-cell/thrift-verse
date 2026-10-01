import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { DayRowProps } from "./DayRow.types";

/** One day inside Performance's "By day" ListGroup — the table behind the chart. */
export function DayRow({ day, meta, amount }: DayRowProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${day}, ${meta}, ${amount}`}>
      <View style={styles.copy}>
        {/* h5 = 15/21 · caption = 12/16 */}
        <Typography variation="h5" style={styles.day}>
          {day}
        </Typography>
        <Typography variation="caption" style={styles.meta}>
          {meta}
        </Typography>
      </View>
      <Typography variation="h5" style={styles.amount}>
        {amount}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.white },
  copy: { flex: 1, gap: 2 },
  day: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
  amount: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
});
