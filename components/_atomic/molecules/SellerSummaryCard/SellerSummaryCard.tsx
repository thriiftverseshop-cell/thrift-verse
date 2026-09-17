import { ProfileAvatar, VerifiedBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { OutlinePillButton } from "../OutlinePillButton";
import type { SellerSummaryCardProps } from "./SellerSummaryCard.types";

/** Who's selling: avatar, name with the verified tick, a stats line, and View store. */
export function SellerSummaryCard({ name, avatarUri, verified, meta, onViewStore }: SellerSummaryCardProps) {
  return (
    <View style={styles.card}>
      <ProfileAvatar uri={avatarUri} name={name} size={50} />
      <View style={styles.copy}>
        <View style={styles.nameRow}>
          {/* h5 = 15/21 · caption = 12/16 */}
          <Typography variation="h5" style={styles.name} numberOfLines={1}>
            {name}
          </Typography>
          {verified ? <VerifiedBadge /> : null}
        </View>
        {meta ? (
          <Typography variation="caption" style={styles.meta} numberOfLines={2}>
            {meta}
          </Typography>
        ) : null}
      </View>
      <OutlinePillButton label="View store" onPress={onViewStore} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  copy: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
});
