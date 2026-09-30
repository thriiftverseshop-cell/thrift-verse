import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { CheckListProps } from "./CheckList.types";

const DOT = 20;

/** What's needed and what's done — live password rules, verification requirements. */
export function CheckList({ items }: CheckListProps) {
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item.label} style={styles.row} accessible accessibilityLabel={item.met === undefined ? item.label : `${item.label}: ${item.met ? "done" : "not yet"}`}>
          <View style={[styles.dot, item.met && styles.dotMet]}>
            {item.met === false ? null : <LineIcon name="check" size={12} color={item.met ? colors.white : colors.inkFaint} strokeWidth={3} />}
          </View>
          {/* label = 13/18 */}
          <Typography variation="label" style={[styles.label, item.met && styles.labelMet]}>
            {item.label}
          </Typography>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.canvas },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  dotMet: { backgroundColor: colors.success, borderColor: colors.success },
  label: { flex: 1, fontFamily: fonts.medium, color: colors.inkSoft },
  labelMet: { fontFamily: fonts.bold, color: colors.ink },
});
