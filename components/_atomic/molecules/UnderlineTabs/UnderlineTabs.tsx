import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { UnderlineTabsProps } from "./UnderlineTabs.types";

/**
 * Text tabs over a hairline; the active tab is ink with a 2.5px underline.
 * Left-aligned by default; `fill` splits the full width equally instead.
 */
export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onChange,
  fill = false,
}: UnderlineTabsProps<T>) {
  return (
    <View style={[styles.bar, fill && styles.barFill]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            onPress={() => onChange(tab.value)}
            hitSlop={8}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.tab, fill && styles.tabFill, active && styles.tabActive]}
          >
            {tab.icon ? (
              <LineIcon
                name={tab.icon}
                size={18}
                color={active ? colors.ink : colors.inkFaint}
                strokeWidth={active ? 2 : 1.8}
              />
            ) : null}
            {/* h4 = 16/22 */}
            <Typography variation="h4" style={[styles.label, active && styles.labelActive]}>
              {tab.label}
            </Typography>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    gap: 26,
    paddingHorizontal: spacing.gutter + 4,
    paddingTop: spacing.md,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.line,
  },
  barFill: {
    gap: 0,
    paddingHorizontal: 0,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: 2.5,
    borderBottomColor: "transparent",
    marginBottom: -1.5,
  },
  tabFill: {
    flex: 1,
    justifyContent: "center",
  },
  tabActive: {
    borderBottomColor: colors.ink,
  },
  label: {
    fontFamily: fonts.bold,
    color: colors.inkFaint,
  },
  labelActive: {
    color: colors.ink,
  },
});
