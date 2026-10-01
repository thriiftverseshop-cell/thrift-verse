import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { SegmentedTabsProps } from "./SegmentedTabs.types";

const TRACK_PADDING = 4;
const SEGMENT_HEIGHT = controlHeights.small;

/**
 * Two or three views of one screen, side by side in a pill track — the mock's
 * `.seg`. The chosen segment takes an ink fill; the others stay quiet on
 * white. Counts ride beside the label, dimmed, so the control answers "how
 * many of each" before it's touched.
 *
 * This is for segments of the same screen. Filters within one of them are
 * chips (SelectableChip), and separate destinations are tabs (UnderlineTabs).
 *
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedTabsProps<T>) {
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {tabs.map((tab) => {
        const isOn = tab.value === value;
        const spoken = tab.count === undefined ? tab.label : `${tab.label}, ${tab.count}`;

        return (
          <Pressable
            key={tab.value}
            onPress={() => onChange(tab.value)}
            style={styles.slot}
            accessibilityRole="tab"
            accessibilityState={{ selected: isOn }}
            accessibilityLabel={spoken}
          >
            {({ pressed }) => (
              <View style={[styles.segment, isOn && styles.segmentOn, !isOn && pressed && styles.pressed]}>
                {tab.icon ? (
                  <LineIcon
                    name={tab.icon}
                    size={iconSizes.sm}
                    color={isOn ? colors.white : colors.inkSoft}
                    strokeWidth={isOn ? 2 : 1.8}
                  />
                ) : null}
                {/* button = 15/20 bold · caption = 12/16 */}
                <Typography variation="button" style={isOn ? styles.labelOn : styles.label} numberOfLines={1}>
                  {tab.label}
                </Typography>
                {tab.count === undefined ? null : (
                  <Typography variation="caption" style={isOn ? styles.countOn : styles.count}>
                    {tab.count}
                  </Typography>
                )}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: TRACK_PADDING,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  slot: { flex: 1 },
  segment: {
    height: SEGMENT_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius.pill,
  },
  segmentOn: { backgroundColor: colors.ink },
  pressed: { backgroundColor: colors.canvas },
  label: { color: colors.inkSoft, flexShrink: 1 },
  labelOn: { color: colors.white, flexShrink: 1 },
  count: { color: colors.inkFaint },
  countOn: { color: colors.white, opacity: 0.6 },
});
