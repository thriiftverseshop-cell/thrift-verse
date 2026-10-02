import { CalendarIcon, ClockIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, spacing } from "@/constants/tokens";
import { campaignTimeLabels } from "@/lib/campaigns";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { CampaignHeroProps } from "./CampaignHero.types";

/**
 * The campaign's ticket: the same ink gradient and dashed stitch as the home
 * PromoTicket, so tapping the banner reads as the ticket opening up.
 */
export function CampaignHero({ campaign }: CampaignHeroProps) {
  const { countdown, deadline } = campaignTimeLabels(campaign);

  return (
    <LinearGradient
      colors={[colors.ink, colors.inkDeep, colors.inkLift]}
      locations={[0, 0.62, 1]}
      start={{ x: 0, y: 0.2 }}
      end={{ x: 1, y: 0.8 }}
      style={styles.ticket}
    >
      <View style={styles.stitch} pointerEvents="none" />

      {/* overline = 11/14 caps */}
      <Typography variation="overline" style={styles.overline}>
        {"Thriftverse presents"}
      </Typography>
      {/* display = 36/42 */}
      <Typography variation="display" style={styles.name} accessibilityRole="header">
        {campaign.name}
      </Typography>
      {campaign.prizeHeadline ? (
        // h3 = 17
        <Typography variation="h3" style={styles.prize}>
          {campaign.prizeHeadline}
        </Typography>
      ) : null}
      {campaign.tagline ? (
        <Typography variation="body-sm" style={styles.tagline}>
          {campaign.tagline}
        </Typography>
      ) : null}

      <View style={styles.chips}>
        <View style={[styles.chip, styles.chipStrong]}>
          <ClockIcon size={13} color={colors.ink} />
          <Typography variation="label" style={styles.chipStrongText}>
            {countdown}
          </Typography>
        </View>
        <View style={styles.chip}>
          <CalendarIcon width={13} height={13} color={alpha(colors.white, 0.7)} />
          <Typography variation="label" style={styles.chipText}>
            {deadline}
          </Typography>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  ticket: {
    borderRadius: radius.gallery,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    overflow: "hidden",
  },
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
  overline: { color: alpha(colors.white, 0.55), letterSpacing: 1.2 },
  name: { marginTop: 6, color: colors.amber, letterSpacing: -0.5 },
  prize: { marginTop: 2, fontFamily: fonts.extrabold, color: colors.white },
  tagline: { marginTop: 6, color: alpha(colors.white, 0.65) },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 28,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.18),
  },
  chipStrong: { backgroundColor: colors.amber, borderColor: colors.amber },
  chipText: { color: alpha(colors.white, 0.8) },
  chipStrongText: { fontFamily: fonts.bold, color: colors.ink },
});
