import { ProfileAvatar } from "@/components/_atomic/atoms";
import {
  CircleIconButton,
  OutlinePillButton,
  ProfileCompletionCard,
  ProfileStat,
} from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { missingStepsLine } from "@/lib/profile-completion";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProfileHeaderProps } from "./ProfileHeader.types";

/**
 * Top of the closet profile (Flow 01 E): a quiet "+" on the left to list or
 * post (the profile is buyer-first, so selling waits here rather than in the
 * grid); on the right, My Orders bag (amber dot while an order is on its way,
 * as on Home) and settings gear, avatar, name,
 * "@handle · Thrifter", the Listings / Sold / Followers / Following row (Sold
 * opens Earnings), then
 * Edit profile + Share closet. The avatar carries a completion ring with the
 * percent — amber until the profile is finished, then green — and while it is
 * unfinished a "Complete your profile" card sits under the buttons. Both open
 * Edit profile.
 */
export function ProfileHeader({
  name,
  handle,
  roleLabel,
  shareLabel,
  avatarUri,
  stats,
  completion,
  onOpenSettings,
  onCreate,
  onOpenOrders,
  hasOrderInTransit = false,
  onEditProfile,
  onShare,
  onPressSold,
  onPressFollowers,
  onPressFollowing,
}: ProfileHeaderProps) {
  const subtitle = handle ? `@${handle} · ${roleLabel}` : roleLabel;
  const unfinished = completion && !completion.isComplete ? completion : null;

  return (
    <View>
      <View style={styles.topBar}>
        {onCreate ? (
          <CircleIconButton icon="plus" onPress={onCreate} accessibilityLabel="Create — list an item or post a reel" />
        ) : null}
        <View style={styles.topBarEnd}>
          <CircleIconButton
            icon="bag"
            showDot={hasOrderInTransit}
            onPress={onOpenOrders}
            accessibilityLabel={hasOrderInTransit ? "My orders, an order is on its way" : "My orders"}
          />
          <CircleIconButton icon="gear" onPress={onOpenSettings} accessibilityLabel="Settings" />
        </View>
      </View>

      <View style={styles.identity}>
        {completion ? (
          <Pressable
            onPress={onEditProfile}
            accessibilityRole="button"
            accessibilityLabel={
              unfinished ? `Complete your profile, ${unfinished.percent}% done` : "Edit profile, 100% complete"
            }
          >
            {({ pressed }) => (
              <View style={pressed && styles.pressed}>
                <ProfileAvatar uri={avatarUri} name={name} completion={completion.progress} />
              </View>
            )}
          </Pressable>
        ) : (
          <ProfileAvatar uri={avatarUri} name={name} />
        )}
        {/* h2 = 20/26 · label = 13/18 */}
        <Typography variation="h2" style={styles.name} numberOfLines={1}>
          {name}
        </Typography>
        <Typography variation="label" style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Typography>

        <View style={styles.stats}>
          <ProfileStat value={stats.listings} label="Listings" />
          <ProfileStat value={stats.sold} label="Sold" onPress={onPressSold} />
          <ProfileStat value={stats.followers} label="Followers" onPress={onPressFollowers} />
          <ProfileStat value={stats.following} label="Following" onPress={onPressFollowing} />
        </View>
      </View>

      <View style={styles.actions}>
        <OutlinePillButton label="Edit profile" onPress={onEditProfile} style={styles.action} />
        <OutlinePillButton label={shareLabel} icon="share" onPress={onShare} style={styles.action} />
      </View>

      {unfinished ? (
        <View style={styles.completion}>
          <ProfileCompletionCard
            progress={unfinished.progress}
            description={missingStepsLine(unfinished.missing)}
            onPress={onEditProfile}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    paddingTop: 8,
    paddingHorizontal: spacing.gutter,
  },
  // Pushed right whether or not the "+" is there.
  topBarEnd: { flexDirection: "row", gap: 10, marginLeft: "auto" },
  identity: { alignItems: "center", paddingHorizontal: spacing.gutter },
  pressed: { opacity: 0.8 },
  name: { marginTop: 12, fontFamily: fonts.extrabold, color: colors.ink },
  subtitle: { marginTop: 2, fontFamily: fonts.regular, color: colors.inkFaint },
  stats: { flexDirection: "row", gap: 20, marginTop: 16 },
  actions: { flexDirection: "row", gap: 10, paddingTop: 18, paddingHorizontal: spacing.gutter },
  action: { flex: 1 },
  completion: { paddingTop: 14, paddingHorizontal: spacing.gutter },
});
