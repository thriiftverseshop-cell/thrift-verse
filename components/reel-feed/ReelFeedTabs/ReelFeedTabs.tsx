import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelFeedTabsProps } from "./ReelFeedTabs.types";

/**
 * Following / For You over the video, styled after TikTok's top row: 17pt
 * bold labels, the inactive one dimmed, and a short centred bar under the
 * active one. No backdrop — a text shadow keeps it legible on bright video.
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
            hitSlop={10}
            style={styles.tab}
          >
            <Typography variation="h3" style={[styles.label, active && styles.labelActive]}>
              {tab.label}
            </Typography>
            <View style={[styles.indicator, active && styles.indicatorActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 24, paddingTop: 6, paddingBottom: 4 },
  tab: { alignItems: "center" },
  label: {
    color: alpha(colors.white, 0.6),
    fontFamily: fonts.bold,
    textShadowColor: alpha(colors.ink, 0.35),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  labelActive: { color: colors.white },
  indicator: { width: 24, height: 3, borderRadius: 1.5, marginTop: 5, backgroundColor: "transparent" },
  indicatorActive: { backgroundColor: colors.white },
});
