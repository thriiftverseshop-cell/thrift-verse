import { OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useReceiptActions } from "@/hooks/useReceiptActions";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PurchaseDockProps } from "./PurchaseDock.types";

/** Buyer's order actions: the receipt (Download / Share), and Cancel while it's still allowed. */
export function PurchaseDock({ order, canCancel, onCancel }: PurchaseDockProps) {
  const insets = useSafeAreaInsets();
  const receipt = useReceiptActions(order);

  return (
    <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      <View style={styles.row}>
        <OutlinePillButton label={receipt.busy === "download" ? "Saving…" : "Receipt"} onPress={receipt.download} style={styles.half} />
        <OutlinePillButton label={receipt.busy === "share" ? "Preparing…" : "Share"} icon="share" onPress={receipt.share} style={styles.half} />
      </View>
      {canCancel ? (
        <Pressable onPress={onCancel} hitSlop={8} accessibilityRole="button" style={styles.cancel}>
          {/* button = 15/20 bold */}
          <Typography variation="button" style={styles.cancelText}>
            Cancel order
          </Typography>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { gap: 6, paddingTop: 12, paddingHorizontal: spacing.gutter, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  cancel: { alignSelf: "center", paddingVertical: spacing.xs },
  cancelText: { fontFamily: fonts.bold, color: colors.error },
});
