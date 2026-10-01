import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { RadioCardProps } from "./RadioCard.types";

const RING = 22;

/**
 * One choice in a list — radio ring, title, a line of detail, and something
 * on the right (a price, "Not enough"). Selected cards get an ink border.
 * Disabled cards stay visible so the reason can be read. Styling lives on the
 * inner View: NativeWind drops a Pressable style function.
 */
export function RadioCard({ title, subtitle, trailing, selected, disabled = false, onPress, children }: RadioCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={[title, subtitle].filter(Boolean).join(", ")}
    >
      {({ pressed }) => (
        <View style={[styles.card, selected && styles.selected, disabled && styles.disabled, pressed && styles.pressed]}>
          <View style={styles.row}>
            <View style={[styles.ring, selected && styles.ringOn]}>{selected ? <View style={styles.dot} /> : null}</View>
            <View style={styles.copy}>
              {/* h5 = 15/21 · caption = 12/16 */}
              <Typography variation="h5" style={styles.title}>
                {title}
              </Typography>
              {subtitle ? (
                <Typography variation="caption" style={styles.subtitle}>
                  {subtitle}
                </Typography>
              ) : null}
            </View>
            {trailing}
          </View>
          {children}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  selected: { borderColor: colors.ink },
  disabled: { opacity: 0.55 },
  pressed: { backgroundColor: colors.canvas },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  ringOn: { borderColor: colors.ink },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  subtitle: { color: colors.inkFaint },
});
