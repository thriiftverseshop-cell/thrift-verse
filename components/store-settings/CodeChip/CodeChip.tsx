import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { CodeChipProps } from "./CodeChip.types";

/**
 * A short code on a quiet bordered tag — the value on store Settings' Offer
 * code and Referral code rows. Display only; the row around it is the button.
 */
export function CodeChip({ code }: CodeChipProps) {
  return (
    <View style={styles.chip}>
      {/* label = 13/18 */}
      <Typography variation="label" style={styles.code} numberOfLines={1}>
        {code}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexShrink: 1,
    maxWidth: 140,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  code: { fontFamily: fonts.bold, color: colors.ink, letterSpacing: 1 },
});
