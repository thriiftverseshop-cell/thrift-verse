import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, radius, typeScale } from "@/constants/tokens";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { PromoTicketProps } from "./PromoTicket.types";

/** Ticket height (mock 100 × ~1.2). Holds label 18 + headline 26 + CTA 32 with 14 padding. */
export const PROMO_TICKET_HEIGHT = 120;

/** Dark, dashed-stitch promo "ticket": label pill, two-tone headline, CTA, art on the right. */
export function PromoTicket({
  label,
  eyebrow,
  headline,
  highlight,
  ctaLabel,
  caption,
  art,
  onPress,
}: PromoTicketProps) {
  const spoken = [label, eyebrow, `${headline}${highlight ?? ""}`, caption, ctaLabel];

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken.filter(Boolean).join(". ")}>
      <LinearGradient
        colors={[colors.ink, colors.inkDeep, colors.inkLift]}
        locations={[0, 0.62, 1]}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.8 }}
        style={styles.ticket}
      >
        <View style={styles.stitch} pointerEvents="none" />
        <View style={styles.copy}>
          <View style={styles.labelPill}>
            <Typography variation="overline" style={styles.labelText} numberOfLines={1}>
              {label.toUpperCase()}
            </Typography>
          </View>
          <Typography variation="h2" style={styles.headline} numberOfLines={1}>
            {eyebrow ? <Typography variation="overline" style={styles.eyebrow}>{`${eyebrow}  `}</Typography> : null}
            {headline}
            {highlight ? <Typography variation="h2" style={styles.highlight}>{highlight}</Typography> : null}
          </Typography>
          <View style={styles.ctaRow}>
            <View style={styles.cta}>
              <Typography variation="label" style={styles.ctaText}>{ctaLabel}</Typography>
            </View>
            {caption ? (
              <Typography variation="caption" style={styles.caption} numberOfLines={1}>{caption}</Typography>
            ) : null}
          </View>
        </View>
        {art}
      </LinearGradient>
    </Pressable>
  );
}

// Sizes come from the type ramp: overline 11/14 · h2 20/26 · label 13/18 · caption 12/16.
/** One line box for the whole headline, eyebrow and highlight included. */
const HEADLINE_LINE = typeScale.h2.lineHeight;

const styles = StyleSheet.create({
  ticket: {
    height: PROMO_TICKET_HEIGHT,
    borderRadius: radius.gallery,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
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
  copy: { flex: 1, zIndex: 2 },
  labelPill: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    backgroundColor: colors.amber,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  labelText: { fontFamily: fonts.extrabold, letterSpacing: 1, color: colors.ink },
  headline: {
    marginVertical: 6,
    fontFamily: fonts.extrabold,
    letterSpacing: -0.3,
    color: colors.white,
    lineHeight: HEADLINE_LINE,
    includeFontPadding: false,
  },
  // Nested spans keep the headline's line box. A smaller lineHeight inside a
  // Text collapses the whole line in RN, which clipped the 20pt glyphs.
  eyebrow: { lineHeight: HEADLINE_LINE, letterSpacing: 1.2, color: alpha(colors.white, 0.55) },
  highlight: { lineHeight: HEADLINE_LINE, fontFamily: fonts.extrabold, color: colors.amber },
  ctaRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  cta: {
    height: controlHeights.chip,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    justifyContent: "center",
  },
  ctaText: { fontFamily: fonts.extrabold, color: colors.ink },
  caption: { flexShrink: 1, fontFamily: fonts.semibold, color: alpha(colors.white, 0.6) },
});
