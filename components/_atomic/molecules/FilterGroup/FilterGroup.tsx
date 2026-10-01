import { Typography } from "@/components/ui/Typography";
import { colors } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { FilterGroupProps } from "./FilterGroup.types";

/** A titled block of filter options: caps label, then the options below it. */
export function FilterGroup({ label, children, wrap = true }: FilterGroupProps) {
  return (
    <View style={styles.group}>
      {/* overline = 11/14 bold caps */}
      <Typography variation="overline" style={styles.label}>
        {label}
      </Typography>
      <View style={wrap ? styles.wrap : styles.stack}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    paddingTop: 18,
    gap: 10,
  },
  label: {
    color: colors.inkFaint,
  },
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  stack: {
    gap: 10,
  },
});
