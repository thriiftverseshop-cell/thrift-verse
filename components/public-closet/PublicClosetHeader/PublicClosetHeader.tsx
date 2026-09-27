import { LineIcon, ProfileAvatar } from "@/components/_atomic/atoms";
import { OutlinePillButton, ProfileStat } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PublicClosetHeaderProps } from "./PublicClosetHeader.types";

/**
 * Top of someone else's closet: who they are, where they are, what they have
 * listed and sold, then Follow — Share sits in the screen's top bar. The same
 * shape as your own profile header (Flow 01 E) so a closet reads the same
 * whoever is looking.
 */
export function PublicClosetHeader({
  name,
  handle,
  roleLabel,
  verified,
  avatarUri,
  bio,
  district,
  stats,
  onPressFollowers,
  onPressFollowing,
  following,
  followsYou = false,
  showFollow,
  onToggleFollow,
}: PublicClosetHeaderProps) {
  const subtitle = [handle ? `@${handle}` : null, roleLabel, followsYou ? "Follows you" : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <View>
      <View style={styles.identity}>
        <ProfileAvatar uri={avatarUri} name={name} />

        <View style={styles.nameRow}>
          {/* h2 = 20/26 · label = 13/18 · caption = 12/16 */}
          <Typography variation="h2" style={styles.name} numberOfLines={1}>
            {name}
          </Typography>
          {verified ? (
            <View style={styles.verified} accessibilityLabel="Verified seller">
              <LineIcon name="check" size={12} color={colors.white} strokeWidth={3} />
            </View>
          ) : null}
        </View>

        <Typography variation="label" style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Typography>

        {district ? (
          <View style={styles.district}>
            <LineIcon name="pin" size={12} color={colors.inkFaint} strokeWidth={1.8} />
            <Typography variation="caption" style={styles.districtText}>
              {district}
            </Typography>
          </View>
        ) : null}

        {bio ? (
          <Typography variation="caption" style={styles.bio} numberOfLines={3}>
            {bio}
          </Typography>
        ) : null}

        <View style={styles.stats}>
          <ProfileStat value={stats.listings} label="Listings" />
          <ProfileStat value={stats.sold} label="Sold" />
          <ProfileStat value={stats.followers ?? 0} label="Followers" onPress={onPressFollowers} />
          <ProfileStat value={stats.following ?? 0} label="Following" onPress={onPressFollowing} />
        </View>
      </View>

      {showFollow ? (
        <View style={styles.actions}>
          <OutlinePillButton
            label={following ? "Following" : followsYou ? "Follow back" : "Follow"}
            variant={following ? "outline" : "solid"}
            onPress={onToggleFollow}
            style={styles.action}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: "center", paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  name: { fontFamily: fonts.extrabold, color: colors.ink, flexShrink: 1 },
  verified: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.amber,
  },
  subtitle: { marginTop: 2, fontFamily: fonts.regular, color: colors.inkFaint },
  district: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.ink, 0.04),
  },
  districtText: { color: colors.inkSoft, fontFamily: fonts.medium },
  bio: { marginTop: 10, textAlign: "center", color: colors.inkSoft, lineHeight: 17 },
  // Four stats, so the closet profile's tighter gap.
  stats: { flexDirection: "row", gap: 20, marginTop: 16 },
  actions: { flexDirection: "row", gap: 10, paddingTop: 18, paddingHorizontal: spacing.gutter },
  action: { flex: 1 },
});
