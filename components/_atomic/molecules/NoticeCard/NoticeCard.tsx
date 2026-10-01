import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { NoticeCardProps, NoticeTone } from "./NoticeCard.types";

const TONES: Record<NoticeTone, { background: string; border: string; title: string }> = {
  error: { background: colors.errorSurface, border: colors.errorBorder, title: colors.errorText },
  warning: { background: colors.warningSurface, border: colors.warningBorder, title: colors.warningText },
  success: { background: colors.successSurface, border: colors.successBorder, title: colors.successText },
  info: { background: colors.infoSurface, border: colors.infoBorder, title: colors.infoText },
  neutral: { background: colors.canvas, border: colors.line, title: colors.ink },
};

/** Tinted card for something the reader needs to know — a cancellation, a refund case. */
export function NoticeCard({ tone, title, lines = [], children }: NoticeCardProps) {
  const palette = TONES[tone];

  return (
    <View style={[styles.card, { backgroundColor: palette.background, borderColor: palette.border }]} accessibilityRole="summary">
      {/* h5 = 15/21 · body-sm = 15/21 */}
      <Typography variation="h5" style={[styles.title, { color: palette.title }]}>
        {title}
      </Typography>
      {lines.filter(Boolean).map((line) => (
        <Typography key={line} variation="body-sm" style={styles.line}>
          {line}
        </Typography>
      ))}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 4, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderRadius: radius.card },
  title: { fontFamily: fonts.bold },
  line: { color: colors.inkSoft },
});
