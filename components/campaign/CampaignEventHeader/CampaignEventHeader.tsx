import { ClockIcon, CoinsIcon, ShippingBoxIcon, TagFillIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, spacing } from "@/constants/tokens";
import { campaignCountdownText, mechanicCards, type MechanicKind } from "@/lib/campaign-page";
import { formatCampaignDate } from "@/lib/campaigns";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { CampaignHero } from "../CampaignHero";
import type { CampaignEventHeaderProps } from "./CampaignEventHeader.types";

const ICON_SIZE = 18;

function MechanicIcon({ kind }: { kind: MechanicKind }) {
  if (kind === "free_delivery") return <ShippingBoxIcon width={ICON_SIZE} height={ICON_SIZE} color={colors.caramel} />;
  if (kind === "coin_boost") return <CoinsIcon size={ICON_SIZE} color={colors.caramel} />;
  return <TagFillIcon width={ICON_SIZE} height={ICON_SIZE} color={colors.caramel} />;
}

/**
 * The top of a campaign page (073): the poster (or the ticket hero when there
 * is none), name, summary, countdown, and one card per mechanic switched on —
 * "20% off Jackets & Shoes", "Free delivery over Rs 1,500", "2× coins on orders".
 */
export function CampaignEventHeader({ page, names }: CampaignEventHeaderProps) {
  const { width } = useWindowDimensions();
  const posterWidth = width - spacing.gutter * 2;
  const countdown = campaignCountdownText(page);
  const cards = mechanicCards(page, names);

  return (
    <View style={styles.wrap}>
      {page.posterWideUrl ? (
        <>
          <Image
            source={{ uri: page.posterWideUrl }}
            style={[styles.poster, { width: posterWidth, height: posterWidth / 3 }]}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
            accessibilityLabel={page.name}
          />
          <View style={styles.titleBlock}>
            <Typography variation="h1" accessibilityRole="header">
              {page.name}
            </Typography>
            {page.summary ? (
              <Typography variation="body-sm" style={styles.summary}>
                {page.summary}
              </Typography>
            ) : null}
            <View style={styles.countdown}>
              <ClockIcon size={13} color={colors.ink} />
              <Typography variation="label" style={styles.countdownText}>
                {countdown}
              </Typography>
            </View>
          </View>
        </>
      ) : (
        <>
          <CampaignHero
            campaign={{ ...page, prizeHeadline: null }}
            // A giveaway keeps its own chips ("12 days left" · "Closes Oct 21").
            labels={page.hasGiveaway ? undefined : { countdown, deadline: `Ends ${formatCampaignDate(page.endsAt)}` }}
          />
          {page.summary ? (
            <Typography variation="body-sm" style={styles.summary}>
              {page.summary}
            </Typography>
          ) : null}
        </>
      )}

      {cards.length > 0 ? (
        <View style={styles.cards}>
          {cards.map((card) => (
            <View key={card.key} style={styles.card}>
              <View style={styles.iconWrap}>
                <MechanicIcon kind={card.kind} />
              </View>
              <View style={styles.cardText}>
                <Typography variation="h4">{card.title}</Typography>
                {card.lines.map((line) => (
                  <Typography key={line} variation="body-sm" style={styles.cardLine}>
                    {line}
                  </Typography>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  poster: {
    borderRadius: radius.gallery,
    backgroundColor: alpha(colors.ink, 0.06),
  },
  titleBlock: { gap: 6 },
  summary: { color: colors.inkSoft },
  countdown: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    height: 28,
    marginTop: 4,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.amber,
  },
  countdownText: { fontFamily: fonts.bold, color: colors.ink },
  cards: { gap: spacing.sm },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.tanWash,
  },
  cardText: { flex: 1, gap: 2 },
  cardLine: { color: colors.inkSoft },
});
