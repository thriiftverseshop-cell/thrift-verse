import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CreateOptionRowProps } from "./CreateOptionRow.types";

const DISC = 48;

/**
 * One thing you can post, on the Create sheet: a tan disc, what it is, how
 * long it takes. Styling lives on the inner View: NativeWind drops a
 * Pressable style function.
 */
export function CreateOptionRow({ icon, title, description, onPress }: CreateOptionRowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${description}`}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <View style={styles.disc}>
            <LineIcon name={icon} size={iconSizes.lg} color={colors.caramel} strokeWidth={1.9} />
          </View>
          <View style={styles.text}>
            {/* h4 = 16/22 · caption = 12/16 */}
            <Typography variation="h4" style={styles.title}>
              {title}
            </Typography>
            <Typography variation="caption" style={styles.description}>
              {description}
            </Typography>
          </View>
          <LineIcon name="chevron-right" size={iconSizes.md} color={colors.inkFaint} strokeWidth={2} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.tanWash,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: fonts.extrabold, color: colors.ink },
  description: { color: colors.inkSoft },
});
