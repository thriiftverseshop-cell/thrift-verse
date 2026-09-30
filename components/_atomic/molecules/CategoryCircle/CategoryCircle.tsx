import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, iconSizes } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CategoryCircleProps } from "./CategoryCircle.types";

const CIRCLE = controlHeights.categoryCircle;

/** Round category button with a label underneath. */
export function CategoryCircle({
  label,
  icon,
  onPress,
  highlighted = false,
  accessibilityLabel,
}: CategoryCircleProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: highlighted }}
      style={styles.item}
    >
      {({ pressed }) => (
        <>
          <View style={[styles.circle, highlighted && styles.circleOn, pressed && styles.pressed]}>
            <LineIcon
              name={icon}
              size={iconSizes.lg}
              strokeWidth={1.7}
              color={highlighted ? colors.caramel : colors.ink}
            />
          </View>
          <Typography
            variation="caption"
            numberOfLines={1}
            style={[styles.label, highlighted && styles.labelOn]}
          >
            {label}
          </Typography>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    width: CIRCLE + 12,
    alignItems: "center",
    gap: 8,
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  circleOn: {
    backgroundColor: colors.tanWash,
    borderColor: alpha(colors.amber, 0.3),
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
  // caption = 12/16.
  label: {
    fontFamily: fonts.bold,
    color: colors.inkSoft,
  },
  labelOn: {
    color: colors.caramel,
  },
});
