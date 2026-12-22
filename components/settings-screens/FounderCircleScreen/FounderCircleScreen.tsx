import { ActionDock, CheckList, NoticeCard } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, spacing } from "@/constants/tokens";
import { useInfluencerEnabled } from "@/hooks/useIsClosetLayout";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import { SettingsPage } from "../SettingsPage";

const BENEFITS = [
  { label: "A permanent Founder badge on your profile" },
  { label: "Early access to new features" },
  { label: "Priority placement in the marketplace" },
];

/** The Founder Circle: what members get, and where you stand. */
export function FounderCircleScreen() {
  const router = useRouter();
  const profile = useAppSelector((s) => s.profile.profile);
  const isFounder = !!profile?.is_founder;
  // With the influencer flag off there's nothing to apply for; an approved
  // influencer reads as the Founder creator they also are.
  const influencerEnabled = useInfluencerEnabled();
  const isInfluencer = influencerEnabled && !!profile?.is_influencer;
  const roles = [
    isInfluencer && "Influencer",
    !isInfluencer && profile?.is_founder_creator && "Creator",
    profile?.is_founder_seller && "Seller",
  ].filter(Boolean);

  return (
    <SettingsPage
      title="Founder Circle"
      dock={isFounder || !influencerEnabled ? undefined : <ActionDock label="Apply as an influencer" onPress={() => router.push("/settings/influencer")} />}
    >
      {isFounder ? (
        <>
          <View style={styles.badge}>
            {/* overline = 11/14 caps · h3 = 17/24 */}
            <Typography variation="overline" style={styles.badgeLabel}>
              Founder
            </Typography>
            <Typography variation="h3" style={styles.badgeName}>
              {profile?.name ?? "You"}
            </Typography>
          </View>
          <NoticeCard
            tone="success"
            title="You're in the Founder Circle"
            lines={[roles.length ? `Recognised as a founding ${roles.join(" and ").toLowerCase()}.` : "Thanks for being here from the start."]}
          />
        </>
      ) : influencerEnabled ? (
        <NoticeCard
          tone="neutral"
          title="Join as an influencer"
          lines={[
            "Approved Thriftverse influencers join the Founder Circle. Only verified accounts can apply, from the Influencer page.",
            "If you were invited and don't see your badge yet, write to us from Help & support.",
          ]}
        />
      ) : (
        <NoticeCard
          tone="neutral"
          title="Invite only for now"
          lines={["If you were invited and don't see your badge yet, write to us from Help & support."]}
        />
      )}

      <Typography variation="overline" style={styles.sectionLabel}>
        What members get
      </Typography>
      <CheckList items={isFounder ? BENEFITS.map((b) => ({ ...b, met: true })) : BENEFITS} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    gap: 4,
    paddingVertical: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.3),
    backgroundColor: colors.tanWash,
  },
  badgeLabel: { color: colors.caramel },
  badgeName: { fontFamily: fonts.extrabold, color: colors.ink },
  sectionLabel: { color: colors.inkFaint, paddingHorizontal: 6, marginTop: spacing.xs },
});
