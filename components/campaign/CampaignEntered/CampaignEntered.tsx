import { SuccessMark } from "@/components/_atomic/atoms";
import { CopyChip, NoticeCard } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius, spacing } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { formatCampaignDate, formatCampaignPhone } from "@/lib/campaigns";
import * as Sharing from "expo-sharing";
import { LinearGradient } from "expo-linear-gradient";
import React, { useRef, useState } from "react";
import { Linking, StyleSheet, View, type ViewInstance } from "react-native";
import { captureRef } from "react-native-view-shot";
import { CampaignHowItWorks } from "../CampaignHowItWorks";
import { CampaignRules } from "../CampaignRules";
import type { CampaignEnteredProps } from "./CampaignEntered.types";

const ACTIVITY_LABEL = { thriftcoins: "ThriftCoin", reel: "Reel" } as const;

/**
 * After entering — and every time an entered account comes back. Unlike the
 * old web page the code isn't "shown once": it's on this screen for as long as
 * the campaign is, with how the rest of it works, so entrants without WhatsApp
 * miss nothing. The ticket below is also the image shared from "Share entry card".
 */
export function CampaignEntered({ campaign, entry, username }: CampaignEnteredProps) {
  const toast = useToast();
  const cardRef = useRef<ViewInstance>(null);
  const [sharing, setSharing] = useState(false);

  const shareCard = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync()) || !cardRef.current) {
        toast.error("Sharing isn't available — take a screenshot instead");
        return;
      }
      const uri = await captureRef(cardRef, { format: "png", quality: 1, result: "tmpfile" });
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: `${campaign.name} entry`,
        UTI: "public.png",
      });
    } catch (error) {
      console.error("Sharing the entry card failed:", error);
      toast.error("Couldn't share the card — take a screenshot instead");
    } finally {
      setSharing(false);
    }
  };

  const channelUrl = campaign.whatsappChannelUrl;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <SuccessMark size={72} />
        {/* h1 = 24 */}
        <Typography variation="h1" style={styles.title} accessibilityRole="header">
          {"You're officially in"}
        </Typography>
        <Typography variation="body-sm" style={styles.subtitle}>
          {`Your ${campaign.name} entry is recorded.`}
        </Typography>
      </View>

      {entry.resubmitCount > 0 ? (
        <NoticeCard
          tone="info"
          title="Resubmitted — we're checking it again"
          lines={["Your code stays the same. If anything else needs fixing, we'll let you know."]}
        />
      ) : null}

      {/* collapsable={false} keeps the View on Android so captureRef finds it. */}
      <View ref={cardRef} collapsable={false} style={styles.cardShadow}>
        <LinearGradient
          colors={[colors.ink, colors.inkDeep, colors.inkLift]}
          locations={[0, 0.62, 1]}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 0.8 }}
          style={styles.card}
        >
          <View style={styles.stitch} pointerEvents="none" />
          <Typography variation="overline" style={styles.cardOverline}>
            {`Thriftverse · ${campaign.name}`}
          </Typography>
          <Typography variation="caption" style={styles.cardLabel}>
            {"Participation code"}
          </Typography>
          {/* display = 36/42 */}
          <Typography variation="display" style={styles.code} accessibilityLabel={`Code ${entry.code.split("").join(" ")}`}>
            {entry.code}
          </Typography>
          <View style={styles.cardRule} />
          <View style={styles.cardRow}>
            <View style={styles.cardCol}>
              <Typography variation="caption" style={styles.cardLabel}>
                {"Name"}
              </Typography>
              <Typography variation="label" style={styles.cardValue} numberOfLines={1}>
                {entry.fullName}
              </Typography>
              {username ? (
                <Typography variation="caption" style={styles.cardMuted} numberOfLines={1}>
                  {`@${username}`}
                </Typography>
              ) : null}
            </View>
            <View style={styles.cardCol}>
              <Typography variation="caption" style={styles.cardLabel}>
                {"WhatsApp"}
              </Typography>
              <Typography variation="label" style={styles.cardValue} numberOfLines={1}>
                {formatCampaignPhone(entry.whatsappPhone)}
              </Typography>
              <Typography variation="caption" style={styles.cardMuted}>
                {`${ACTIVITY_LABEL[entry.activity]} · ${formatCampaignDate(entry.createdAt)}`}
              </Typography>
            </View>
          </View>
        </LinearGradient>
      </View>

      <CopyChip label="Your code" value={entry.code} />

      <View style={styles.actions}>
        {channelUrl ? (
          <Button
            label="Join our WhatsApp channel"
            size="hero"
            fullWidth
            onPress={() =>
              Linking.openURL(channelUrl)
                .then(() => track(Events.CAMPAIGN_WHATSAPP_JOINED))
                .catch(() => {})
            }
          />
        ) : null}
        <Button
          label="Share entry card"
          variant="secondary"
          size="large"
          fullWidth
          isLoading={sharing}
          onPress={shareCard}
        />
        {channelUrl ? (
          // caption = 12/16
          <Typography variation="caption" style={styles.optional}>
            {"No WhatsApp? You're still entered — everything you need is below, and on this screen any time."}
          </Typography>
        ) : null}
      </View>

      <View style={styles.next}>
        {/* overline = 11/14 caps */}
        <Typography variation="overline" style={styles.nextTitle}>
          {"How it works from here"}
        </Typography>
        <CampaignHowItWorks campaign={campaign} entry={entry} />
      </View>

      <CampaignRules campaign={campaign} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  head: { alignItems: "center", gap: 6, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  title: { marginTop: spacing.md, color: colors.ink, textAlign: "center" },
  subtitle: { color: colors.inkSoft, textAlign: "center" },
  cardShadow: { borderRadius: radius.gallery, backgroundColor: colors.ink },
  card: { borderRadius: radius.gallery, padding: spacing.lg, overflow: "hidden" },
  stitch: {
    position: "absolute",
    top: 7,
    right: 7,
    bottom: 7,
    left: 7,
    borderRadius: radius.gallery - 6,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: alpha(colors.amber, 0.45),
  },
  cardOverline: { color: alpha(colors.white, 0.55), letterSpacing: 1.2 },
  cardLabel: { marginTop: spacing.md, color: alpha(colors.white, 0.55) },
  // The code is the point of the card: the display size, tabular, spaced out.
  code: { marginTop: 4, letterSpacing: 8, color: colors.amber, fontVariant: ["tabular-nums"] },
  cardRule: {
    marginTop: spacing.md,
    height: 1,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: alpha(colors.white, 0.18),
  },
  cardRow: { flexDirection: "row", gap: spacing.md },
  cardCol: { flex: 1 },
  cardValue: { marginTop: 2, color: colors.white },
  cardMuted: { marginTop: 2, color: alpha(colors.white, 0.55) },
  actions: { gap: 10 },
  optional: { color: colors.inkFaint, textAlign: "center" },
  next: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  nextTitle: { color: colors.inkFaint },
});
