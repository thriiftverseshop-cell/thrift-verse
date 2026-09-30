import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { QuantityRowProps } from "./QuantityRow.types";

const STEP = 36;

/** "Quantity  − 2 +" — minus is outlined, plus fills ink while more are in stock. */
export function QuantityRow({ value, max, onChange }: QuantityRowProps) {
  const canLess = value > 1;
  const canMore = value < max;
  const step = (next: number) => {
    Haptics.selectionAsync().catch(() => {});
    onChange(next);
  };

  return (
    <View style={styles.row}>
      {/* h5 = 15/21 · h3 = 17/24 */}
      <Typography variation="h5" style={styles.label}>
        Quantity
      </Typography>
      <View style={styles.stepper} accessibilityRole="adjustable" accessibilityValue={{ min: 1, max, now: value }}>
        <Pressable onPress={() => step(value - 1)} disabled={!canLess} hitSlop={6} accessibilityRole="button" accessibilityLabel="One fewer">
          <View style={[styles.button, !canLess && styles.disabled]}>
            <LineIcon name="minus" size={iconSizes.sm} color={colors.ink} strokeWidth={2.2} />
          </View>
        </Pressable>
        <Typography variation="h3" style={styles.value}>
          {value}
        </Typography>
        <Pressable onPress={() => step(value + 1)} disabled={!canMore} hitSlop={6} accessibilityRole="button" accessibilityLabel="One more">
          <View style={[styles.button, canMore ? styles.buttonOn : styles.disabled]}>
            <LineIcon name="plus" size={iconSizes.sm} color={canMore ? colors.white : colors.ink} strokeWidth={2.2} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  label: { fontFamily: fonts.bold, color: colors.ink },
  stepper: { flexDirection: "row", alignItems: "center", gap: 16 },
  button: {
    width: STEP,
    height: STEP,
    borderRadius: STEP / 2,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  disabled: { opacity: 0.4 },
  value: { minWidth: 20, textAlign: "center", fontFamily: fonts.extrabold, color: colors.ink },
});
