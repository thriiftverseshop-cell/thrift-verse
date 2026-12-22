import { OutlinePillButton } from "@/components/_atomic/molecules";
import { ProfileSummary } from "@/components/closet-profile/ProfileSummary";
import { spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PublicClosetHeaderProps } from "./PublicClosetHeader.types";

/**
 * Top of someone else's closet: the same ProfileSummary as your own Profile
 * tab (avatar and stats, name and role, bio, city), then Follow — so a
 * closet reads the same whoever is looking. Share sits in the screen's top
 * bar; on your own closet there is no Follow.
 */
export function PublicClosetHeader({
  name,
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
  return (
    <View>
      <ProfileSummary
        name={name}
        roleLabel={roleLabel}
        verified={verified}
        followsYou={followsYou}
        avatarUri={avatarUri}
        stats={[
          { label: "Sold", value: stats.sold },
          { label: "Followers", value: stats.followers, onPress: onPressFollowers },
          { label: "Following", value: stats.following, onPress: onPressFollowing },
        ]}
        bio={bio}
        city={district}
      />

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
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 14,
    paddingHorizontal: spacing.gutter,
  },
  action: { flex: 1 },
});
