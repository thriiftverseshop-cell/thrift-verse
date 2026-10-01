import { ThumbStack } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { TopProductRowProps } from "./TopProductRow.types";

/**
 * A best seller inside a ListGroup: rank, photo, name, how many sold and what
 * they netted. Styling lives on the inner View: NativeWind drops a Pressable
 * style function.
 */
export function TopProductRow({ rank, thumb, title, meta, amount, onPress }: TopProductRowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Number ${rank}, ${title}, ${meta}, ${amount}`}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          {/* label = 13/18 · h5 = 15/21 · caption = 12/16 */}
          <Typography variation="label" style={styles.rank}>
            {rank}
          </Typography>
          <ThumbStack uris={thumb ? [thumb] : []} size={48} />
          <View style={styles.copy}>
            <Typography variation="h5" style={styles.title} numberOfLines={1}>
              {title}
            </Typography>
            <Typography variation="caption" style={styles.meta} numberOfLines={1}>
              {meta}
            </Typography>
          </View>
          <Typography variation="h5" style={styles.amount}>
            {amount}
          </Typography>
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
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  rank: { width: 16, textAlign: "center", fontFamily: fonts.extrabold, color: colors.inkFaint, fontVariant: ["tabular-nums"] },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
  amount: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
});
