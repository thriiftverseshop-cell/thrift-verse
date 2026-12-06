import { CoinBadge, ProfileAvatar } from "@/components/_atomic/atoms";
import { CircleIconButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { HomeHeaderProps } from "./HomeHeader.types";

/** Mock 42 × ~1.2, plus the ring. */
const AVATAR = 52;

/**
 * Home section 1 — greeting header: avatar, "Hey {name}" over the coin
 * balance, then My Orders (bag) and notifications (bell). The bag's badge
 * counts orders on their way; the bell's, unread notifications.
 * An unfinished profile puts a progress ring on the avatar; tapping it goes
 * to finish the profile.
 */
export function HomeHeader({
  firstName,
  avatarUrl,
  profileCompletion,
  coins,
  ordersInTransit,
  unreadNotifications,
  onPressCoins,
  onPressOrders,
  onPressNotifications,
  onPressAvatar,
}: HomeHeaderProps) {
  const coinText = coins === null ? "Earn Thrift Coins" : `${coins.toLocaleString()} coins`;
  const incomplete = profileCompletion !== null && profileCompletion !== undefined && profileCompletion < 1;
  // Home only rings the avatar while there's something left to add; the
  // Profile screen is where the finished 100% ring lives.
  const avatar = (
    <ProfileAvatar uri={avatarUrl} name={firstName} size={AVATAR} completion={incomplete ? profileCompletion : null} />
  );

  return (
    <View style={styles.row}>
      {onPressAvatar ? (
        <Pressable
          onPress={onPressAvatar}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={
            incomplete
              ? `Complete your profile, ${Math.floor((profileCompletion ?? 0) * 100)}% done`
              : "Your profile"
          }
        >
          {({ pressed }) => <View style={pressed && styles.pressed}>{avatar}</View>}
        </Pressable>
      ) : (
        avatar
      )}

      <View style={styles.greeting}>
        <Typography variation="h2" style={styles.name} numberOfLines={1}>
          Hey {firstName}
        </Typography>
        <Pressable onPress={onPressCoins} hitSlop={8} style={styles.coins} accessibilityRole="button">
          <CoinBadge size={18} />
          <Typography variation="label" style={styles.coinText}>
            {coinText}
          </Typography>
        </Pressable>
      </View>

      <View style={styles.actions}>
        <CircleIconButton
          icon="bag"
          count={ordersInTransit}
          onPress={onPressOrders}
          accessibilityLabel={
            ordersInTransit > 0
              ? `My orders, ${ordersInTransit} ${ordersInTransit === 1 ? "order" : "orders"} on the way`
              : "My orders"
          }
        />
        <CircleIconButton
          icon="bell"
          count={unreadNotifications}
          onPress={onPressNotifications}
          accessibilityLabel={
            unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : "Notifications"
          }
        />
      </View>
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
  pressed: { opacity: 0.8 },
  // Type ramp: h2 = 20/26 (name) · label = 13/18 (coins).
  greeting: { flex: 1 },
  name: { fontFamily: fonts.extrabold, letterSpacing: -0.3, color: colors.ink },
  coins: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2, alignSelf: "flex-start" },
  coinText: { fontFamily: fonts.bold, color: colors.caramel },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
});
