import { LineIcon } from "@/components/_atomic/atoms";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelFeedStateProps } from "./ReelFeedStates.types";

/**
 * The dark empty, offline and end-of-feed panels (Flow 04 V4–V6, note 13).
 *
 * At launch these are the screens most people will meet, so none of them
 * apologises: each says why it's empty and hands over the action that fills it.
 */
export function ReelFeedState({
  icon,
  title,
  body,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  accent,
}: ReelFeedStateProps) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.disc, accent && styles.discAccent]}>
        <LineIcon name={icon} size={24} color={accent ? colors.ink : colors.white} />
      </View>
      <Typography variation="h3" style={styles.title}>
        {title}
      </Typography>
      <Typography variation="body-xs" style={styles.body}>
        {body}
      </Typography>
      {primaryLabel && onPrimary ? (
        <View style={styles.actions}>
          {/* On ink, the filled primary has to be the light one. */}
          <Button label={primaryLabel} variant="tertiary" onPress={onPrimary} />
          {secondaryLabel && onSecondary ? (
            <Pressable onPress={onSecondary} accessibilityRole="button">
              {({ pressed }) => (
                <View style={[styles.ghost, pressed && styles.ghostPressed]}>
                  <Typography variation="button" style={styles.ghostText}>
                    {secondaryLabel}
                  </Typography>
                </View>
              )}
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 36,
    paddingBottom: 60,
  },
  disc: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: alpha(colors.white, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  discAccent: { backgroundColor: colors.amber },
  title: { color: colors.white, fontFamily: fonts.extrabold, marginTop: 6, textAlign: "center" },
  body: { color: alpha(colors.white, 0.72), textAlign: "center", lineHeight: 18, maxWidth: 300 },
  actions: { alignSelf: "stretch", gap: 9, marginTop: spacing.md },
  // A translucent pill: the quiet action on a dark ground, since the shared
  // Button has no on-dark outline variant.
  ghost: {
    height: 46,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(colors.white, 0.14),
  },
  ghostPressed: { opacity: 0.75 },
  ghostText: { color: colors.white },
});
