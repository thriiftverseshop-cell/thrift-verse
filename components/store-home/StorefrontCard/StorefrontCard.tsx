import { LineIcon } from "@/components/_atomic/atoms";
import { CircleIconButton, OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, fonts, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { StorefrontCardProps } from "./StorefrontCard.types";

/**
 * The store's public link: what it is, why it matters, and the three things
 * an owner does with it — open it, copy it, or show its QR code.
 */
export function StorefrontCard({ displayUrl, onVisit, onCopy, onShowQr }: StorefrontCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.disc}>
          <LineIcon name="store" size={iconSizes.md} color={colors.ink} />
        </View>
        <View style={styles.copy}>
          {/* overline = 11/14 caps · h4 = 16/22 */}
          <Typography variation="overline" style={styles.label}>
            Your storefront
          </Typography>
          <Typography variation="h4" style={styles.url} numberOfLines={1} selectable>
            {displayUrl}
          </Typography>
        </View>
      </View>

      {/* caption = 12/16 */}
      <Typography variation="caption" style={styles.hint}>
        Put it in your social bio — buyers order straight from it and always see what&apos;s in stock.
      </Typography>

      <View style={styles.actions}>
        <OutlinePillButton label="Visit store" icon="globe" variant="solid" onPress={onVisit} style={styles.visit} />
        <CircleIconButton icon="copy" size={controlHeights.small} onPress={onCopy} accessibilityLabel="Copy store link" />
        <CircleIconButton icon="qr" size={controlHeights.small} onPress={onShowQr} accessibilityLabel="Show store QR code" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  disc: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  copy: { flex: 1, gap: 2 },
  label: { color: colors.inkFaint },
  url: { fontFamily: fonts.bold, color: colors.ink },
  hint: { marginTop: 12, color: colors.inkSoft },
  actions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  visit: { flex: 1 },
});
