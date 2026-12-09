import { StatusBadge, VerifiedBadge } from "@/components/_atomic/atoms";
import { CircleIconButton, OutlinePillButton, ProfileStat } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { StoreCover } from "../StoreCover";
import type { StoreIdentityProps } from "./StoreIdentity.types";

/**
 * Who the store is, on its own Profile tab (Seller view): the tan cover band
 * with the avatar hung over it, the name with its verified tick and Founder
 * mark, "@handle · Store", the bio, the three counts buyers judge a store by,
 * and Edit profile / Share store.
 *
 * Nothing here manages stock — products and reels live in My Shop — so this
 * screen reads the way a buyer meets the store, which is the point of it.
 */
export function StoreIdentity({
  name,
  handle,
  roleLabel,
  bio,
  avatarUri,
  isFounder,
  isVerified,
  stats,
  hasUnreadNotifications,
  onOpenNotifications,
  onOpenSettings,
  onOpenShop,
  onOpenFollowers,
  onOpenFollowing,
  onEditProfile,
  onShare,
}: StoreIdentityProps) {
  const subtitle = handle ? `@${handle} · ${roleLabel}` : roleLabel;

  return (
    <View>
      <View style={styles.topBar}>
        <CircleIconButton
          icon="bell"
          showDot={hasUnreadNotifications}
          onPress={onOpenNotifications}
          accessibilityLabel={hasUnreadNotifications ? "Notifications, unread" : "Notifications"}
        />
        <CircleIconButton icon="gear" onPress={onOpenSettings} accessibilityLabel="Settings" />
      </View>

      <StoreCover name={name} avatarUri={avatarUri} />

      <View style={styles.identity}>
        <View style={styles.nameRow}>
          {/* h2 = 20/26 · label = 13/18 · body-sm = 15/21 */}
          <Typography variation="h2" style={styles.name} numberOfLines={1}>
            {name}
          </Typography>
          {isVerified ? <VerifiedBadge /> : null}
          {/* A word, not the amber tick: that one means "verified". */}
          {isFounder ? <StatusBadge label="Founder" tone="neutral" style={styles.founder} /> : null}
        </View>
        <Typography variation="label" style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Typography>
        {bio ? (
          <Typography variation="body-sm" style={styles.bio} numberOfLines={3}>
            {bio}
          </Typography>
        ) : null}

        <View style={styles.stats}>
          <ProfileStat value={stats.products} label="Products" onPress={onOpenShop} />
          <ProfileStat value={stats.followers ?? 0} label="Followers" onPress={onOpenFollowers} />
          <ProfileStat value={stats.following ?? 0} label="Following" onPress={onOpenFollowing} />
        </View>
      </View>

      <View style={styles.actions}>
        <OutlinePillButton label="Edit profile" icon="pencil" variant="solid" onPress={onEditProfile} style={styles.action} />
        <OutlinePillButton label="Share store" icon="share" onPress={onShare} style={styles.action} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 10,
    paddingTop: 8,
    paddingBottom: 10,
    paddingHorizontal: spacing.gutter,
  },
  identity: { alignItems: "center", paddingHorizontal: spacing.gutter },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: "100%", marginTop: 12 },
  name: { flexShrink: 1, fontFamily: fonts.extrabold, color: colors.ink },
  founder: { alignSelf: "center" },
  subtitle: { marginTop: 2, fontFamily: fonts.regular, color: colors.inkFaint },
  bio: { marginTop: 10, textAlign: "center", color: colors.inkSoft },
  stats: { flexDirection: "row", gap: 20, marginTop: 16 },
  actions: { flexDirection: "row", gap: 10, paddingTop: 16, paddingHorizontal: spacing.gutter },
  action: { flex: 1 },
});
