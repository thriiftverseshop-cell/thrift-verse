import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ListGroupProps } from "./ListGroup.types";

/**
 * Caps section label over a bordered, rounded list with hairlines between
 * rows — Settings' "MONEY" and "APP" groups, My Orders' past orders.
 */
export function ListGroup({ label, action, children, style }: ListGroupProps) {
  const rows = React.Children.toArray(children).filter(Boolean);
  if (rows.length === 0) return null;

  return (
    <View style={style}>
      {label ? (
        <View style={styles.header}>
          {/* overline = 11/14 bold caps */}
          <Typography
            variation="overline"
            style={styles.label}
            accessibilityRole="header"
          >
            {label}
          </Typography>
          {action}
        </View>
      ) : null}
      <View style={styles.list}>
        {rows.map((row, index) => (
          <View key={index} style={index > 0 && styles.divider}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter + 4,
    paddingBottom: 10,
  },
  label: { color: colors.inkFaint },
  list: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
    overflow: "hidden",
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
});
