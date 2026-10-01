import { ProfileAvatar } from "@/components/_atomic/atoms";
import { CircleIconButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { StoreHomeHeaderProps } from "./StoreHomeHeader.types";

const AVATAR = 52;

/**
 * Top of the store Home: the owner's avatar, a greeting over their store
 * handle, and notifications (amber dot when something is unread). The
 * Buyer/Seller switch lives in Settings now — Home is the store's desk.
 */
export function StoreHomeHeader({
  firstName,
  handle,
  storeName,
  avatarUrl,
  hasUnreadNotifications,
  onPressNotifications,
}: StoreHomeHeaderProps) {
  return (
    <View style={styles.row}>
      <ProfileAvatar uri={avatarUrl} name={firstName} size={AVATAR} />
      <View style={styles.greeting}>
        {/* h2 = 20/26 · label = 13/18 */}
        <Typography variation="h2" style={styles.name} numberOfLines={1}>
          {`Hi ${firstName}`}
        </Typography>
        <Typography variation="label" style={styles.store} numberOfLines={1}>
          {handle ? `@${handle}` : storeName}
        </Typography>
      </View>
      <CircleIconButton
        icon="bell"
        showDot={hasUnreadNotifications}
        onPress={onPressNotifications}
        accessibilityLabel={hasUnreadNotifications ? "Notifications, unread" : "Notifications"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
    paddingHorizontal: spacing.gutter,
  },
  greeting: { flex: 1 },
  name: { fontFamily: fonts.extrabold, letterSpacing: -0.3, color: colors.ink },
  store: { marginTop: 2, fontFamily: fonts.semibold, color: colors.inkSoft },
});
