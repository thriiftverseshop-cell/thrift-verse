import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ListRowProps } from "./ListRow.types";

const DISC = 40;

/**
 * Menu row: icon disc, label, optional value on the right, chevron. The
 * "danger" tone is Log out — red text on a pink disc, no chevron. Styling
 * lives on the inner View: NativeWind drops a Pressable style function.
 */
export function ListRow({ icon, label, value, valueTone = "faint", onPress, tone = "default", showChevron }: ListRowProps) {
  const danger = tone === "danger";
  const chevron = showChevron ?? !danger;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={typeof value === "string" ? `${label}, ${value}` : label}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <View style={[styles.disc, danger && styles.discDanger]}>
            <LineIcon name={icon} size={iconSizes.md} color={danger ? colors.error : colors.ink} />
          </View>
          {/* h5 = 15/21 semibold · label = 13/18 */}
          <Typography variation="h5" style={[styles.label, danger && styles.labelDanger]} numberOfLines={1}>
            {label}
          </Typography>
          {typeof value === "string" ? (
            <Typography variation="label" style={valueTone === "caramel" ? styles.valueCaramel : styles.value} numberOfLines={1}>
              {value}
            </Typography>
          ) : (
            value
          )}
          {chevron ? <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.inkFaint} strokeWidth={2} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  discDanger: { backgroundColor: colors.errorSurface },
  label: { flex: 1, color: colors.ink },
  labelDanger: { color: colors.error },
  value: { fontFamily: fonts.medium, color: colors.inkFaint },
  valueCaramel: { fontFamily: fonts.bold, color: colors.caramel },
});
