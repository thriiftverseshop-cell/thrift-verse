import { VerifiedBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { FollowButton } from "../FollowButton";
import type { StoreResultRowProps } from "./StoreResultRow.types";

const AVATAR = 48;

/**
 * Store or closet in search results: avatar, name with verified tick, one meta
 * line, and Follow. Styling lives on the inner View: NativeWind drops a
 * Pressable style function.
 */
export function StoreResultRow({
  name,
  avatarUri,
  verified,
  meta,
  following,
  followsYou,
  onToggleFollow,
  onPress,
}: StoreResultRowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[name, meta].filter(Boolean).join(", ")}>
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <View style={styles.avatar}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImage} contentFit="cover" />
            ) : (
              <Typography variation="h3" style={styles.initial}>
                {name.charAt(0).toUpperCase()}
              </Typography>
            )}
          </View>

          <View style={styles.text}>
            <View style={styles.nameRow}>
              {/* h4 = 16/22 · caption = 12/16 */}
              <Typography variation="h4" style={styles.name} numberOfLines={1}>
                {name}
              </Typography>
              {verified ? <VerifiedBadge size={16} /> : null}
            </View>
            {meta ? (
              <Typography variation="caption" style={styles.meta} numberOfLines={2}>
                {meta}
              </Typography>
            ) : null}
          </View>

          {onToggleFollow ? <FollowButton following={following} followsYou={followsYou} onPress={onToggleFollow} name={name} /> : null}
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
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: colors.tanWash,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  initial: { fontFamily: fonts.bold, color: colors.caramel },
  text: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
});
