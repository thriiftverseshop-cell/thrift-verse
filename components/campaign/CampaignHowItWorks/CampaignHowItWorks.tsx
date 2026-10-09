import { LineIcon, type LineIconName } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { formatCampaignDate, formatCampaignPhone } from "@/lib/campaigns";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { CampaignHowItWorksProps } from "./CampaignHowItWorks.types";

/**
 * What happens after entering: where updates come from, what's left to do,
 * how winners are picked and how prizes reach them. Shown in the post-entry
 * sheet and on the entered screen, so an entrant without WhatsApp still has
 * everything here in the app.
 */
export function CampaignHowItWorks({ campaign, entry }: CampaignHowItWorksProps) {
  const closes = formatCampaignDate(campaign.endsAt);

  const steps: { icon: LineIconName; title: string; body: string }[] = [
    {
      icon: "bell",
      title: "Getting updates",
      body: campaign.whatsappChannelUrl
        ? `Reminders, the results date and the winners are posted on our WhatsApp channel first. Your entry is also kept here — open ${campaign.name} from Home any time.`
        : "Open this screen from Home any time to see your code and the latest details.",
    },
    {
      icon: "check",
      title: "Taking part",
      body:
        entry.activity === "reel"
          ? `Your code ${entry.code} is your entry — there's nothing more to submit. Keep your reel public and keep following our pages until results are out.`
          : `Your code ${entry.code} is your entry — there's nothing more to submit. Your top-up already counts; just keep following our pages until results are out.`,
    },
    {
      icon: "shield-check",
      title: "How winners are picked",
      body: `Entries close ${closes}. Our team then checks every entry — your activity and your details — and picks the winners. Before a prize is confirmed, we ask winners for their social usernames to check the follows. Entries that don't check out are disqualified.`,
    },
    {
      icon: "coins",
      title: "Prizes & results",
      body: [
        campaign.prizeHeadline ? `${campaign.prizeHeadline}.` : null,
        campaign.resultsLabel ? `${campaign.resultsLabel}.` : null,
        `If you win, we contact you on ${formatCampaignPhone(entry.whatsappPhone)} — keep that number active.`,
      ]
        .filter(Boolean)
        .join(" "),
    },
  ];

  return (
    <View style={styles.list}>
      {steps.map((step) => (
        <View key={step.title} style={styles.row}>
          <View style={styles.iconTile}>
            <LineIcon name={step.icon} size={18} color={colors.ink} />
          </View>
          <View style={styles.copy}>
            {/* h5 · body-sm = 15/21 */}
            <Typography variation="h5" style={styles.title}>
              {step.title}
            </Typography>
            <Typography variation="body-sm" style={styles.body}>
              {step.body}
            </Typography>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: "row", gap: 12 },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: radius.img,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvasSunk,
  },
  copy: { flex: 1, gap: 2 },
  title: { color: colors.ink },
  body: { color: colors.inkSoft },
});
