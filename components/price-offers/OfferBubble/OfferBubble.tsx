import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OfferBubbleProps } from "./OfferBubble.types";

/**
 * One step of a negotiation, chat style: my moves on the right in ink, the
 * other side's on the left on canvas, and what the app did (expired, closed,
 * bought) as a small centred line.
 */
export function OfferBubble({ text, side, time }: OfferBubbleProps) {
  if (side === "system") {
    return (
      <View style={styles.system} accessibilityRole="text">
        {/* caption = 12/16 */}
        <Typography variation="caption" style={styles.systemText}>
          {time ? `${text} · ${time}` : text}
        </Typography>
      </View>
    );
  }

  const mine = side === "mine";
  return (
    <View style={[styles.wrap, mine ? styles.wrapMine : styles.wrapTheirs]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
        {/* h4 = 16/22 */}
        <Typography variation="h4" style={[styles.text, mine && styles.textMine]}>
          {text}
        </Typography>
      </View>
      {time ? (
        <Typography variation="caption" style={styles.time}>
          {time}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { maxWidth: "78%", gap: 4 },
  wrapMine: { alignSelf: "flex-end", alignItems: "flex-end" },
  wrapTheirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.card },
  bubbleMine: { backgroundColor: colors.ink, borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: colors.canvas, borderBottomLeftRadius: 6 },
  text: { fontFamily: fonts.bold, color: colors.ink, fontVariant: ["tabular-nums"] },
  textMine: { color: colors.white },
  time: { paddingHorizontal: 4, color: colors.inkFaint },
  system: { alignSelf: "center", paddingHorizontal: 12, paddingVertical: 4 },
  systemText: { textAlign: "center", color: colors.inkFaint },
});
