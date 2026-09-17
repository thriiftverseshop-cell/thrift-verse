import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ProfileStatProps } from "./ProfileStat.types";

/** One profile number over its caps label — "12 / LISTINGS". */
export function ProfileStat({ value, label }: ProfileStatProps) {
  const count = formatCount(value);

  return (
    <View style={styles.stat} accessible accessibilityLabel={`${count} ${label}`}>
      {/* h3 = 17/24 · overline = 11/14 caps */}
      <Typography variation="h3" style={styles.value}>
        {count}
      </Typography>
      <Typography variation="overline" style={styles.label}>
        {label}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { alignItems: "center", minWidth: 64 },
  value: { fontFamily: fonts.extrabold, color: colors.ink },
  label: { marginTop: 2, color: colors.inkFaint },
});
