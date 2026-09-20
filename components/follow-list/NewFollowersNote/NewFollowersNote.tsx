import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { NewFollowersNoteProps } from "./NewFollowersNote.types";

/** "5 new followers this week" — the one number a seller checks this list for. */
export function NewFollowersNote({ count }: NewFollowersNoteProps) {
  if (count <= 0) return null;

  return (
    <View style={styles.note}>
      <View style={styles.dot} />
      {/* label = 13/18 */}
      <Typography variation="label" style={styles.text}>
        {`${formatCount(count)} new ${count === 1 ? "follower" : "followers"} this week`}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.tanWash,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.amber },
  text: { fontFamily: fonts.bold, color: colors.caramel },
});
