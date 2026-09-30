import { CoinBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { CoinNoteProps } from "./CoinNote.types";

/** Tan pill with the TC coin — "You'll earn 34 coins on this order with eSewa". */
export function CoinNote({ text, align = "start" }: CoinNoteProps) {
  return (
    <View style={[styles.pill, align === "center" && styles.center]} accessibilityRole="text">
      <CoinBadge />
      {/* label = 13/18 */}
      <Typography variation="label" style={styles.text}>
        {text}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.3),
    backgroundColor: colors.tanWash,
  },
  center: { alignSelf: "center" },
  text: { flexShrink: 1, fontFamily: fonts.extrabold, color: colors.caramel },
});
