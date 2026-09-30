import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProfileStatProps } from "./ProfileStat.types";

/**
 * One profile number over its caps label — "12 / LISTINGS". With `onPress` it
 * is a button; styling stays on the inner View, since NativeWind drops a
 * Pressable style function.
 */
export function ProfileStat({ value, label, onPress }: ProfileStatProps) {
  const count = formatCount(value);
  const stat = (pressed: boolean) => (
    <View style={[styles.stat, pressed && styles.pressed]}>
      {/* h3 = 17/24 · overline = 11/14 caps */}
      <Typography variation="h3" style={styles.value}>
        {count}
      </Typography>
      <Typography variation="overline" style={styles.label}>
        {label}
      </Typography>
    </View>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`${count} ${label}`}>
        {stat(false)}
      </View>
    );
  }

  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${count} ${label}`}>
      {({ pressed }) => stat(pressed)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stat: { alignItems: "center", minWidth: 64 },
  pressed: { opacity: 0.6 },
  value: { fontFamily: fonts.extrabold, color: colors.ink },
  label: { marginTop: 2, color: colors.inkFaint },
});
