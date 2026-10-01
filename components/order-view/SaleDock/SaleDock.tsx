import { OutlinePillButton } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { colors, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SaleDockProps } from "./SaleDock.types";

/** A new sale's next step: send it to NCM for pickup — and fix the buyer's details first if needed. */
export function SaleDock({ canEdit, onEdit, onSendToNcm }: SaleDockProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      {canEdit ? <OutlinePillButton label="Edit details" onPress={onEdit} style={styles.edit} /> : null}
      <View style={styles.primary}>
        <Button label="Send to NCM" onPress={onSendToNcm} noShadow />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  edit: { flex: 1 },
  primary: { flex: 1.4 },
});
