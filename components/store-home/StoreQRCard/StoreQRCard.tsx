import { LOGOS } from "@/constants/logos";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React, { forwardRef } from "react";
import { StyleSheet, View, type ViewInstance } from "react-native";
import QRCode from "react-native-qrcode-svg";
import type { StoreQRCardProps } from "./StoreQRCard.types";

/**
 * The store's QR code as a card that stands on its own once shared: store
 * name, the code (Thriftverse mark in the middle), the link and a small
 * "Powered by Thriftverse". The ref is the view that gets captured as a PNG,
 * so it must not be collapsed.
 */
export const StoreQRCard = forwardRef<ViewInstance, StoreQRCardProps>(function StoreQRCard(
  { url, displayUrl, storeName, size = 200 },
  ref,
) {
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      {/* h3 = 17/24 · caption = 12/16 */}
      <Typography variation="h3" style={styles.name} numberOfLines={1}>
        {storeName}
      </Typography>
      <Typography variation="caption" style={styles.sub}>
        Scan to visit my store
      </Typography>

      <View style={styles.frame}>
        <QRCode
          value={url}
          size={size}
          color={colors.ink}
          backgroundColor={colors.canvas}
          logo={LOGOS.icon}
          logoSize={size * 0.22}
          logoBackgroundColor={colors.white}
          logoBorderRadius={10}
          logoMargin={4}
          ecl="H"
          quietZone={8}
        />
      </View>

      {/* label = 13/18 · overline = 11/14 caps */}
      <Typography variation="label" style={styles.url} numberOfLines={1}>
        {displayUrl}
      </Typography>
      <View style={styles.mark}>
        <View style={styles.dot} />
        <Typography variation="overline" style={styles.markText}>
          Powered by Thriftverse
        </Typography>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    alignSelf: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 20,
    borderRadius: radius.gallery,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  name: { fontFamily: fonts.extrabold, color: colors.ink, textAlign: "center" },
  sub: { marginTop: 2, color: colors.inkFaint, textAlign: "center" },
  frame: {
    marginTop: 18,
    padding: 14,
    borderRadius: radius.img,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  url: { marginTop: 16, fontFamily: fonts.bold, color: colors.ink },
  mark: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.amber },
  markText: { color: colors.inkFaint },
});
