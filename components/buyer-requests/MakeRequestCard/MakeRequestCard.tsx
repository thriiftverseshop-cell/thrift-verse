import { LineIcon, type LineIconName } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { useMyRequestCount } from "@/hooks/useMyRequestCount";
import { requestFormHref } from "@/lib/buyer-requests";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { MakeRequestCardProps } from "./MakeRequestCard.types";

const STEPS: { icon: LineIconName; text: string }[] = [
  { icon: "pencil", text: "Tell us what you want" },
  { icon: "tag", text: "Sellers send their offers" },
  { icon: "send", text: "Get the best on WhatsApp" },
];

/** The ink ramp of the Home promo ticket and the campaign hero. */
const INK = [colors.ink, colors.inkDeep, colors.inkLift] as const;

/**
 * "Can't find it? Make a request" — the way into the request form from
 * Explore, Home and the Looking for? board, in the espresso-and-amber look of
 * the Home promo ticket. Someone who has never posted one (and every guest)
 * gets the big first look: headline, a pretend search field with what they'd
 * ask for, three step tiles and the button. After that (and under a list of
 * results) it's the one-row strip. The whole card is the tap target; styling
 * lives on inner Views because NativeWind drops a Pressable style function.
 */
export function MakeRequestCard({ source, query, category, title, compact = false, style }: MakeRequestCardProps) {
  const router = useRouter();
  const { look, loading } = useMyRequestCount();
  const open = () => router.push(requestFormHref({ source, query, category }) as never);
  const wish = query?.trim();

  if (compact || look === "default") {
    // Until the count is known a first-timer could still get the big card: wait rather than swap.
    if (!compact && loading) return null;
    const heading = title ?? (wish ? "Can't find it?" : "Looking for something?");
    const description = "Request it. Sellers bring it to you.";
    return (
      <Pressable
        onPress={open}
        style={[styles.outer, style]}
        accessibilityRole="button"
        accessibilityLabel={`${heading} ${description} Make a request`}
      >
        {({ pressed }) => (
          <LinearGradient
            colors={INK}
            locations={[0, 0.62, 1]}
            start={{ x: 0, y: 0.2 }}
            end={{ x: 1, y: 0.8 }}
            style={[styles.strip, pressed && styles.pressed]}
          >
            <View style={styles.stripIcon}>
              <LineIcon name="search" size={iconSizes.md} color={colors.ink} strokeWidth={2.2} />
            </View>
            <View style={styles.stripCopy}>
              {/* h4 = 16/22 · label = 13/18 */}
              <Typography variation="h4" style={styles.stripTitle} numberOfLines={1}>
                {heading}
              </Typography>
              <Typography variation="label" style={styles.stripDescription}>
                {description}
              </Typography>
            </View>
            <View style={styles.stripButton}>
              <Typography variation="label" style={styles.stripButtonText}>
                Request
              </Typography>
              <LineIcon name="chevron-right" size={14} color={colors.ink} strokeWidth={2.6} />
            </View>
          </LinearGradient>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable onPress={open} style={[styles.outer, style]} accessibilityRole="button" accessibilityLabel="Make a request">
      {({ pressed }) => (
        <LinearGradient
          colors={INK}
          locations={[0, 0.62, 1]}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 0.8 }}
          style={[styles.card, pressed && styles.pressed]}
        >
          <View style={styles.stitch} pointerEvents="none" />
          <View style={styles.watermark} pointerEvents="none">
            <LineIcon name="hanger" size={150} color={alpha(colors.amber, 0.16)} strokeWidth={1.2} />
          </View>

          {/* overline = 11/14 caps · h1 = 24/30 */}
          <Typography variation="overline" style={styles.overline}>
            {"Request anything · it's free"}
          </Typography>
          <Typography variation="h1" style={styles.title} accessibilityRole="header">
            {title ?? (wish ? "Didn't find it?" : "Can't find it?")}
          </Typography>
          <Typography variation="h1" style={styles.titleAccent}>
            {"We'll find it for you."}
          </Typography>

          {/* What a request looks like: their search, or an example. */}
          <View style={styles.wish}>
            <LineIcon name="search" size={iconSizes.sm} color={alpha(colors.white, 0.6)} strokeWidth={2} />
            <Typography variation="body-sm" style={[styles.wishText, !wish && styles.wishExample]} numberOfLines={1}>
              {wish ? `“${wish}”` : "Black leather jacket, size M…"}
            </Typography>
            <LineIcon name="pencil" size={iconSizes.sm} color={colors.amber} strokeWidth={2} />
          </View>

          <View style={styles.steps}>
            {STEPS.map((step, index) => (
              <View key={step.text} style={styles.step}>
                <View style={styles.stepHead}>
                  <View style={styles.stepIcon}>
                    <LineIcon name={step.icon} size={14} color={colors.ink} strokeWidth={2.2} />
                  </View>
                  {/* caption = 12/16 */}
                  <Typography variation="caption" style={styles.stepNumber}>
                    {`0${index + 1}`}
                  </Typography>
                </View>
                <Typography variation="caption" style={styles.stepText}>
                  {step.text}
                </Typography>
              </View>
            ))}
          </View>

          <View style={styles.button}>
            {/* button = 15/20 */}
            <Typography variation="button" style={styles.buttonText}>
              Make a request
            </Typography>
            <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.ink} strokeWidth={2.6} />
          </View>
        </LinearGradient>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: { marginHorizontal: spacing.gutter },
  pressed: { opacity: 0.94, transform: [{ scale: 0.985 }] },

  // ── First look ──
  card: {
    borderRadius: radius.gallery,
    padding: 22,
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
    borderColor: alpha(colors.amber, 0.4),
  },
  watermark: { position: "absolute", top: -18, right: -30, transform: [{ rotate: "-14deg" }] },
  overline: { color: alpha(colors.white, 0.55), letterSpacing: 1.2 },
  title: { marginTop: 8, fontFamily: fonts.extrabold, letterSpacing: -0.5, color: colors.white },
  titleAccent: { fontFamily: fonts.extrabold, letterSpacing: -0.5, color: colors.amber },
  wish: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
    height: controlHeights.small + 4,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.16),
    backgroundColor: alpha(colors.white, 0.08),
  },
  wishText: { flex: 1, fontFamily: fonts.semibold, color: colors.white },
  wishExample: { fontFamily: fonts.medium, color: alpha(colors.white, 0.5) },
  steps: { flexDirection: "row", gap: 8, marginTop: 14, marginBottom: 18 },
  step: {
    flex: 1,
    gap: 8,
    padding: 10,
    borderRadius: 14,
    backgroundColor: alpha(colors.white, 0.06),
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.08),
  },
  stepHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.amber,
  },
  stepNumber: { fontFamily: fonts.bold, color: alpha(colors.white, 0.35) },
  stepText: { fontFamily: fonts.semibold, color: alpha(colors.white, 0.85) },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: controlHeights.small + 6,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
  },
  buttonText: { color: colors.ink },

  // ── One-row strip ──
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  stripIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.amber,
  },
  stripCopy: { flex: 1, gap: 2 },
  stripTitle: { fontFamily: fonts.extrabold, color: colors.white },
  stripDescription: { fontFamily: fonts.medium, color: alpha(colors.white, 0.65) },
  stripButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    height: 36,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
  },
  stripButtonText: { fontFamily: fonts.bold, color: colors.ink },
});
