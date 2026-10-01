import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, iconSizes, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { SelectableChipProps } from "./SelectableChip.types";

const HEIGHTS = { md: controlHeights.small, sm: 36 } as const;

/**
 * Pill option: outlined at rest, ink when selected. Used for single choices,
 * multi-select filters and dropdown-style chips. Styling lives on the inner
 * View: NativeWind drops a Pressable style function.
 */
export function SelectableChip({
  label,
  selected,
  onPress,
  size = "md",
  role = "radio",
  icon,
  trailingIcon,
  count,
  accessibilityLabel,
}: SelectableChipProps) {
  const height = HEIGHTS[size];
  const tint = selected ? colors.white : colors.inkSoft;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={role === "checkbox" ? { checked: selected } : { selected }}
      accessibilityLabel={accessibilityLabel ?? (count === undefined ? label : `${label}, ${count}`)}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.chip,
            { height, minWidth: height + 12, paddingHorizontal: size === "md" ? 18 : 14 },
            selected && styles.chipOn,
            pressed && !selected && styles.pressed,
          ]}
        >
          {icon ? <LineIcon name={icon} size={iconSizes.sm} color={tint} strokeWidth={2} /> : null}
          {/* button = 15/20 · label = 13/18 */}
          <Typography
            variation={size === "md" ? "button" : "label"}
            style={[styles.label, { color: tint }]}
            numberOfLines={1}
          >
            {label}
          </Typography>
          {count !== undefined ? (
            <Typography
              variation={size === "md" ? "button" : "label"}
              style={[styles.count, { color: selected ? alpha(colors.white, 0.72) : colors.inkFaint }]}
            >
              {count.toLocaleString()}
            </Typography>
          ) : null}
          {trailingIcon ? <LineIcon name={trailingIcon} size={iconSizes.sm} color={tint} strokeWidth={2} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  chipOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  pressed: {
    backgroundColor: colors.canvas,
  },
  label: {
    fontFamily: fonts.semibold,
  },
  count: {
    fontFamily: fonts.bold,
    fontVariant: ["tabular-nums"],
  },
});
