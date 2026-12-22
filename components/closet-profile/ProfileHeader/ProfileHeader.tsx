import { CircleIconButton, OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, fonts, spacing } from "@/constants/tokens";
import { NO_ORDERS_BADGE, ordersBadgeLabel } from "@/lib/home-feed";
import React from "react";
import { StyleSheet, View } from "react-native";
import { ProfileSummary } from "../ProfileSummary";
import type { ProfileHeaderProps } from "./ProfileHeader.types";

/**
 * Top of your own closet profile (Flow 01 E), Instagram-style so the bio and
 * the grid show without scrolling:
 * - top bar: the handle, then My Orders (amber dot while an order is on its
 *   way) and Settings on grey discs;
 * - ProfileSummary — avatar and stats, name and role, bio, city and link.
 *   The avatar shows the completion ring only while the profile is
 *   unfinished; it and the empty bio / city prompts open Edit profile;
 * - "+ List item" (ink, the one create entry), "Edit profile", and Share.
 * Someone else's closet (PublicClosetHeader) shares the same summary.
 */
export function ProfileHeader({
  name,
  handle,
  roleLabel,
  shareLabel,
  avatarUri,
  bio,
  city,
  stats,
  completion,
  onOpenSettings,
  onCreate,
  onOpenOrders,
  ordersBadge = NO_ORDERS_BADGE,
  onEditProfile,
  onShare,
  link,
  onLinkCopied,
  createRef,
  linkRef,
  onPressSold,
  onPressFollowers,
  onPressFollowing,
}: ProfileHeaderProps) {
  const unfinished = completion && !completion.isComplete ? completion : null;

  return (
    <View>
      <View style={styles.topBar}>
        {/* h3 = 17/24 */}
        <Typography variation="h3" style={styles.handle} numberOfLines={1}>
          {handle || name}
        </Typography>
        <CircleIconButton
          icon="bag"
          size={40}
          count={ordersBadge.toShip + ordersBadge.inTransit}
          onPress={onOpenOrders}
          accessibilityLabel={ordersBadgeLabel(ordersBadge)}
        />
        <CircleIconButton icon="gear" size={40} onPress={onOpenSettings} accessibilityLabel="Settings" />
      </View>

      <ProfileSummary
        name={name}
        roleLabel={roleLabel}
        avatarUri={avatarUri}
        completion={unfinished ? unfinished.progress : null}
        onPressAvatar={onEditProfile}
        avatarLabel={unfinished ? `Complete your profile, ${unfinished.percent}% done` : "Edit profile"}
        stats={[
          { label: "Sold", value: stats.sold, onPress: onPressSold },
          { label: "Followers", value: stats.followers, onPress: onPressFollowers },
          { label: "Following", value: stats.following, onPress: onPressFollowing },
        ]}
        bio={bio}
        onAddBio={onEditProfile}
        city={city}
        onAddCity={onEditProfile}
        link={link}
        onLinkCopied={onLinkCopied}
        linkRef={linkRef}
      />

      <View style={styles.actions}>
        {onCreate ? (
          // collapsable={false}: the Home guide measures it on Android too.
          <View ref={createRef} collapsable={false} style={styles.action}>
            <OutlinePillButton label="List item" icon="plus" variant="solid" onPress={onCreate} />
          </View>
        ) : null}
        <OutlinePillButton label="Edit profile" onPress={onEditProfile} style={styles.action} />
        <CircleIconButton
          icon="share"
          variant="outline"
          size={controlHeights.small}
          onPress={onShare}
          accessibilityLabel={shareLabel}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 4,
    paddingHorizontal: spacing.gutter,
  },
  handle: { flex: 1, fontFamily: fonts.extrabold, color: colors.ink },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 14,
    paddingHorizontal: spacing.gutter,
  },
  action: { flex: 1 },
});
