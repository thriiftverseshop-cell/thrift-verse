import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { PayoutAccountCardProps } from "./PayoutAccountCard.types";

const QR = 56;

/**
 * Store Earnings: where withdrawals are paid — the linked eSewa wallet with a
 * preview of its QR, and "Change" into Settings → Payment method. InfoCard's
 * shape, with room for the QR.
 */
export function PayoutAccountCard({ handle, qrImageUri, onChange }: PayoutAccountCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        {/* overline = 11/14 caps · label = 13/18 */}
        <Typography variation="overline" style={styles.label}>
          Payout account
        </Typography>
        <Pressable onPress={onChange} hitSlop={14} accessibilityRole="button" accessibilityLabel="Change payout account">
          <Typography variation="label" style={styles.action}>
            Change
          </Typography>
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.qr} accessible accessibilityLabel={qrImageUri ? "eSewa QR code" : "No QR code"}>
          {qrImageUri ? (
            <Image source={{ uri: qrImageUri }} style={styles.qrImage} contentFit="contain" transition={150} />
          ) : (
            <LineIcon name="qr" size={iconSizes.lg} color={colors.inkFaint} />
          )}
        </View>
        <View style={styles.copy}>
          {/* h5 = 15/21 · caption = 12/16 */}
          <Typography variation="h5" style={styles.title}>
            eSewa wallet
          </Typography>
          <Typography variation="caption" style={styles.handle} numberOfLines={1}>
            {handle}
          </Typography>
          <Typography variation="caption" style={styles.hint}>
            Primary payout account
          </Typography>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { color: colors.inkFaint },
  action: { fontFamily: fonts.extrabold, color: colors.caramel },
  body: { flexDirection: "row", alignItems: "center", gap: 14 },
  qr: {
    width: QR,
    height: QR,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.canvas,
    overflow: "hidden",
  },
  qrImage: { width: QR - 8, height: QR - 8 },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  handle: { fontFamily: fonts.semibold, color: colors.inkSoft },
  hint: { color: colors.inkFaint },
});
