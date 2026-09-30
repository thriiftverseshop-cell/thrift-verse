import { CopyChip, NoticeCard, OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { useAppSelector } from "@/store/hooks";
import React from "react";
import { Share, StyleSheet } from "react-native";
import { SettingsPage } from "../SettingsPage";

/**
 * Your invite code. Sharing works today; there are no referral rewards in the
 * app yet, so this screen doesn't promise any.
 */
export function ReferralScreen() {
  const toast = useToast();
  const username = useAppSelector((s) => s.profile.profile?.store_username);
  const code = `${(username || "THRIFT").toUpperCase().slice(0, 6)}24`;

  const share = async () => {
    try {
      await Share.share({
        title: "Join Thriftverse",
        message: `Come thrift with me on Thriftverse — use my code ${code}.\nhttps://thriftverse.shop`,
      });
    } catch {
      toast.error("Couldn't open the share sheet");
    }
  };

  return (
    <SettingsPage title="Invite friends">
      {/* body-sm = 15/21 */}
      <Typography variation="body-sm" style={styles.intro}>
        Share your code with friends who love a good find. They&apos;ll land straight on Thriftverse.
      </Typography>

      <CopyChip label="Your code" value={code} />
      <OutlinePillButton label="Share your code" icon="share" onPress={share} />

      <NoticeCard
        tone="neutral"
        title="Rewards are still to come"
        lines={["Sharing works today. When referral rewards launch, they'll show up right here."]}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
});
