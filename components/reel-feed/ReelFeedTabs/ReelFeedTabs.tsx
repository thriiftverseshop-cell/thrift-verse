import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelFeedTabsProps } from "./ReelFeedTabs.types";

/**
 * Following / For You over the video (Flow 04 V1). Centred and underlined
 * rather than the app's left-aligned UnderlineTabs: there is no header here to
 * align to, and the row has to read as white-on-video.
 */
export function ReelFeedTabs<T extends string>({ tabs, value, onChange }: ReelFeedTabsProps<T>) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            onPress={() => onChange(tab.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            hitSlop={8}
          >
            <View style={[styles.tab, active && styles.tabActive]}>
              <Typography variation="body-xs" style={[styles.label, active && styles.labelActive]}>
                {tab.label}
              </Typography>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 18, paddingTop: 4 },
  tab: { paddingBottom: 3, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: colors.white },
  label: { color: alpha(colors.white, 0.55), fontFamily: fonts.bold },
  labelActive: { color: colors.white },
});
