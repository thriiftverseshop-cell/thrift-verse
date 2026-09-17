import { ProfileAvatar } from "@/components/_atomic/atoms";
import { CircleIconButton, OutlinePillButton, ProfileStat } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ProfileHeaderProps } from "./ProfileHeader.types";

/**
 * Top of the closet profile (Flow 01 E): settings gear, avatar, name,
 * "@handle · Thrifter", the Listings / Followers / Following row, then
 * Edit profile + Share closet.
 */
export function ProfileHeader({
  name,
  handle,
  roleLabel,
  shareLabel,
  avatarUri,
  stats,
  onOpenSettings,
  onEditProfile,
  onShare,
}: ProfileHeaderProps) {
  const subtitle = handle ? `@${handle} · ${roleLabel}` : roleLabel;

  return (
    <View>
      <View style={styles.topBar}>
        <CircleIconButton icon="gear" onPress={onOpenSettings} accessibilityLabel="Settings" />
      </View>

      <View style={styles.identity}>
        <ProfileAvatar uri={avatarUri} name={name} />
        {/* h2 = 20/26 · label = 13/18 */}
        <Typography variation="h2" style={styles.name} numberOfLines={1}>
          {name}
        </Typography>
        <Typography variation="label" style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Typography>

        <View style={styles.stats}>
          <ProfileStat value={stats.listings} label="Listings" />
          <ProfileStat value={stats.followers} label="Followers" />
          <ProfileStat value={stats.following} label="Following" />
        </View>
      </View>

      <View style={styles.actions}>
        <OutlinePillButton label="Edit profile" onPress={onEditProfile} style={styles.action} />
        <OutlinePillButton label={shareLabel} icon="share" onPress={onShare} style={styles.action} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingTop: 8,
    paddingHorizontal: spacing.gutter,
  },
  identity: { alignItems: "center", paddingHorizontal: spacing.gutter },
  name: { marginTop: 12, fontFamily: fonts.extrabold, color: colors.ink },
  subtitle: { marginTop: 2, fontFamily: fonts.regular, color: colors.inkFaint },
  stats: { flexDirection: "row", gap: 28, marginTop: 16 },
  actions: { flexDirection: "row", gap: 10, paddingTop: 18, paddingHorizontal: spacing.gutter },
  action: { flex: 1 },
});
