import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { requestFormHref } from "@/lib/buyer-requests";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { RequestEmptyStateProps } from "./RequestEmptyState.types";

/** The finds orbiting the magnifier — what you could ask for. */
const ORBIT = [
  { emoji: "👗", style: { top: 6, left: 8, transform: [{ rotate: "-12deg" }] } },
  { emoji: "👟", style: { top: 0, right: 6, transform: [{ rotate: "10deg" }] } },
  { emoji: "👜", style: { bottom: 4, left: 0, transform: [{ rotate: "8deg" }] } },
  { emoji: "🕶️", style: { bottom: 0, right: 0, transform: [{ rotate: "-8deg" }] } },
] as const;

/**
 * Explore's "nothing here" screen: a magnifier with a shrug among the things
 * people ask for, what happened and what to try, then the way out — make a
 * request and let sellers bring it. Used for a search with no results and an
 * empty category or picks feed.
 */
export function RequestEmptyState({ source, title, description, query, category }: RequestEmptyStateProps) {
  const router = useRouter();
  const open = () => router.push(requestFormHref({ source, query, category }) as never);

  return (
    <View style={styles.wrap}>
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.halo} />
        <View style={styles.hero}>
          <Typography style={styles.heroEmoji}>🔍</Typography>
          <View style={styles.shrug}>
            <Typography style={styles.shrugEmoji}>🤷</Typography>
          </View>
        </View>
        {ORBIT.map((item) => (
          <View key={item.emoji} style={[styles.satellite, item.style]}>
            <Typography style={styles.satelliteEmoji}>{item.emoji}</Typography>
          </View>
        ))}
      </View>

      {/* h2 = 20/26 · body-sm = 15/21 */}
      <Typography variation="h2" style={styles.title} accessibilityRole="header">
        {title}
      </Typography>
      <Typography variation="body-sm" style={styles.description}>
        {description}
      </Typography>

      <View style={styles.offer}>
        <Typography variation="h4" style={styles.offerTitle}>
          {"Can't find it? We'll find it for you."}
        </Typography>
        {/* label = 13/18 */}
        <Typography variation="label" style={styles.offerText}>
          {"Tell us what you want. Sellers send their offers and we share the best ones on WhatsApp. It's free."}
        </Typography>
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Make a request">
          {({ pressed }) => (
            <View style={[styles.button, pressed && styles.pressed]}>
              <LineIcon name="plus" size={iconSizes.sm} color={colors.white} strokeWidth={2.4} />
              {/* button = 15/20 */}
              <Typography variation="button" style={styles.buttonText}>
                Make a request
              </Typography>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const ART = 168;
const HERO = 96;
const SATELLITE = 46;

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    paddingTop: spacing.lg,
    paddingBottom: spacing.section,
    paddingHorizontal: spacing.gutter,
  },
  art: { width: ART, height: ART, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  halo: {
    position: "absolute",
    width: ART - 16,
    height: ART - 16,
    borderRadius: (ART - 16) / 2,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.tanLine,
  },
  hero: {
    width: HERO,
    height: HERO,
    borderRadius: HERO / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.tanWash,
  },
  heroEmoji: { fontSize: 46, lineHeight: 56 },
  shrug: {
    position: "absolute",
    right: -6,
    bottom: -4,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.tanLine,
  },
  shrugEmoji: { fontSize: 22, lineHeight: 28 },
  satellite: {
    position: "absolute",
    width: SATELLITE,
    height: SATELLITE,
    borderRadius: SATELLITE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  satelliteEmoji: { fontSize: 22, lineHeight: 28 },
  title: { textAlign: "center", fontFamily: fonts.extrabold, letterSpacing: -0.3, color: colors.ink },
  description: { marginTop: 6, textAlign: "center", color: colors.inkSoft },
  offer: {
    alignSelf: "stretch",
    gap: 6,
    marginTop: spacing.lg,
    padding: 18,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.tanLine,
    backgroundColor: colors.tanWash,
  },
  offerTitle: { fontFamily: fonts.extrabold, color: colors.ink },
  offerText: { marginBottom: 8, fontFamily: fonts.medium, color: colors.inkSoft },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: controlHeights.small + 6,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
  },
  pressed: { opacity: 0.85 },
  buttonText: { color: colors.white },
});
