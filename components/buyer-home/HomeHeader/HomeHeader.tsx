import { CoinBadge } from "@/components/_atomic/atoms";
import { CircleIconButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { HomeHeaderProps } from "./HomeHeader.types";

/** Mock 42 × ~1.2. */
const AVATAR = 50;

/**
 * Home section 1 — greeting header: avatar, "Hey {name}" over the coin
 * balance, then My Orders (bag) and notifications (bell). The amber dot on
 * the bag means an order is on its way; on the bell, unread notifications.
 * Store accounts in Buyer view get a store button first, back to Seller view.
 */
export function HomeHeader({
  firstName,
  avatarUrl,
  coins,
  hasOrderInTransit,
  hasUnreadNotifications,
  onPressCoins,
  onPressOrders,
  onPressNotifications,
  onPressSwitchView,
}: HomeHeaderProps) {
  const coinText = coins === null ? "Earn Thrift Coins" : `${coins.toLocaleString()} coins`;

  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatarImage} contentFit="cover" />
        ) : (
          <Typography variation="h2" style={styles.initial}>
            {firstName.charAt(0).toUpperCase()}
          </Typography>
        )}
      </View>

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
        {onPressSwitchView ? (
          <CircleIconButton
            icon="store"
            onPress={onPressSwitchView}
            accessibilityLabel="Switch view, currently Buyer view"
          />
        ) : null}
        <CircleIconButton
          icon="bag"
          showDot={hasOrderInTransit}
          onPress={onPressOrders}
          accessibilityLabel={hasOrderInTransit ? "My orders, an order is on its way" : "My orders"}
        />
        <CircleIconButton
          icon="bell"
          showDot={hasUnreadNotifications}
          onPress={onPressNotifications}
          accessibilityLabel={hasUnreadNotifications ? "Notifications, unread" : "Notifications"}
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
  // 2px white border with a 1.5px line-strong ring outside it.
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    borderWidth: 2,
    borderColor: colors.white,
    boxShadow: `0 0 0 1.5px ${colors.lineStrong}`,
    backgroundColor: colors.tanWash,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  // Type ramp: h2 = 20/26 (name, initial) · label = 13/18 (coins).
  initial: { fontFamily: fonts.bold, color: colors.caramel },
  greeting: { flex: 1 },
  name: { fontFamily: fonts.extrabold, letterSpacing: -0.3, color: colors.ink },
  coins: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2, alignSelf: "flex-start" },
  coinText: { fontFamily: fonts.bold, color: colors.caramel },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
});
