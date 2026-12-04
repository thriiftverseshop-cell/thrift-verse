import { SuccessMark } from "@/components/_atomic/atoms";
import { CopyChip } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { CampaignHowItWorks } from "../CampaignHowItWorks";
import type { CampaignWelcomeSheetProps } from "./CampaignWelcomeSheet.types";

/**
 * Opens once, straight after a successful entry. Joining the WhatsApp channel
 * used to be a required form step; it's asked here instead, with the reasons
 * to join and how the rest of the campaign works. Optional: the same details
 * stay on the entered screen for anyone without WhatsApp.
 */
export function CampaignWelcomeSheet({ visible, campaign, entry, onClose }: CampaignWelcomeSheetProps) {
  const channelUrl = campaign.whatsappChannelUrl;

  const join = () => {
    onClose();
    if (channelUrl) {
      Linking.openURL(channelUrl)
        .then(() => track(Events.CAMPAIGN_WHATSAPP_JOINED))
        .catch(() => {});
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      header={
        <View style={styles.head}>
          <SuccessMark size={56} />
          {/* h2 = 20/26 */}
          <Typography variation="h2" style={styles.title} accessibilityRole="header">
            {"You're in!"}
          </Typography>
          <Typography variation="body-sm" style={styles.subtitle}>
            {`Your ${campaign.name} entry is recorded.`}
          </Typography>
        </View>
      }
      footer={
        <View style={styles.actions}>
          {channelUrl ? (
            <>
              <Button label="Join our WhatsApp channel" size="hero" fullWidth onPress={join} />
              <Button label="Not now" variant="tertiary" size="large" fullWidth onPress={onClose} />
            </>
          ) : (
            <Button label="Done" size="hero" fullWidth onPress={onClose} />
          )}
        </View>
      }
    >
      <View style={styles.body}>
        <CopyChip label="Your code" value={entry.code} />

        {channelUrl ? (
          <View style={styles.pitch}>
            <Typography variation="h5" style={styles.pitchTitle}>
              {"Join us on WhatsApp"}
            </Typography>
            <Typography variation="body-sm" style={styles.pitchText}>
              {
                "Our WhatsApp channel is where we post reminders, the results date and the winners — it's the fastest way to hear if your name comes up."
              }
            </Typography>
          </View>
        ) : null}

        <CampaignHowItWorks campaign={campaign} entry={entry} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: "center", gap: 4, paddingTop: spacing.sm },
  title: { marginTop: spacing.sm, color: colors.ink, textAlign: "center" },
  subtitle: { color: colors.inkSoft, textAlign: "center" },
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  pitch: {
    gap: 4,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  pitchTitle: { color: colors.ink },
  pitchText: { color: colors.inkSoft },
  actions: { gap: 8, paddingBottom: 8 },
});
