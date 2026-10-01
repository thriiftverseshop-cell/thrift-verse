import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { DetailRowProps } from "./DetailRow.types";

const DISC = 40;

/**
 * A ListRow that says more — used by store Settings where a row carries a
 * second line (Offer code: "20% off is live") or a node on the right that a
 * screen reader must still hear (the verification badge, a code chip). Same
 * box as ListRow, so it sits in a ListGroup beside them. Styling lives on the
 * inner View: NativeWind drops a Pressable style function.
 */
export function DetailRow({ icon, label, note, value, valueLabel, onPress, showChevron = true }: DetailRowProps) {
  const spokenValue = typeof value === "string" ? value : valueLabel;
  const spoken = [label, spokenValue, note].filter(Boolean).join(", ");

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <View style={styles.disc}>
            <LineIcon name={icon} size={iconSizes.md} color={colors.ink} />
          </View>
          <View style={styles.copy}>
            {/* h5 = 15/21 · caption = 12/16 · label = 13/18 */}
            <Typography variation="h5" style={styles.label} numberOfLines={1}>
              {label}
            </Typography>
            {note ? (
              <Typography variation="caption" style={styles.note} numberOfLines={1}>
                {note}
              </Typography>
            ) : null}
          </View>
          {typeof value === "string" ? (
            <Typography variation="label" style={styles.value} numberOfLines={1}>
              {value}
            </Typography>
          ) : (
            value
          )}
          {showChevron ? <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.inkFaint} strokeWidth={2} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // ListRow's box.
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 2 },
  label: { color: colors.ink },
  note: { color: colors.inkSoft },
  value: { fontFamily: fonts.medium, color: colors.inkFaint },
});
