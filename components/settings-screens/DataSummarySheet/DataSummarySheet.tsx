import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { DataSummarySheetProps } from "./DataSummarySheet.types";

/** What Thriftverse holds about this account, in plain rows. */
export function DataSummarySheet({ visible, summary, onClose }: DataSummarySheetProps) {
  const groups = summary
    ? [
        { label: "Account", rows: [["Name", summary.name], ["Email", summary.email]] },
        { label: "Membership", rows: [["Member since", summary.memberSince]] },
        {
          label: "Activity",
          rows: [
            ["Active listings", String(summary.activeListings)],
            ["Listings all time", String(summary.totalListings)],
            ["Orders", String(summary.totalOrders)],
          ],
        },
      ]
    : [];

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Your data" subtitle="Everything we hold about your account" footer={<Button label="Done" onPress={onClose} noShadow />}>
      {summary === null ? (
        <ActivityIndicator color={colors.ink} style={styles.loading} />
      ) : (
        groups.map((group) => (
          <View key={group.label} style={styles.group}>
            {/* overline = 11/14 caps · body-sm = 15/21 */}
            <Typography variation="overline" style={styles.groupLabel}>
              {group.label}
            </Typography>
            <View style={styles.card}>
              {group.rows.map(([label, value], index) => (
                <View key={label} style={[styles.row, index > 0 && styles.divider]}>
                  <Typography variation="body-sm" style={styles.label}>
                    {label}
                  </Typography>
                  <Typography variation="body-sm" style={styles.value} numberOfLines={1}>
                    {value}
                  </Typography>
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 32 },
  group: { gap: 6, marginBottom: 14 },
  groupLabel: { color: colors.inkFaint, paddingHorizontal: 4 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  label: { color: colors.inkSoft },
  value: { flexShrink: 1, fontFamily: fonts.bold, color: colors.ink },
});
