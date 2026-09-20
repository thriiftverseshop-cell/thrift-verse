import { colors, shadows } from "@/constants/tokens";
import React from "react";
import {
  Pressable,
  StyleProp,
  View,
  ViewStyle,
  type GestureResponderEvent,
} from "react-native";

/**
 * A circular icon button — the round back affordance from the redesign, and
 * the same shape reused for every other icon-only control (share, heart,
 * close, the floats over a PDP gallery).
 *
 * Pass the icon as an element and leave its colour off; the button injects the
 * right colour for its variant:
 *
 *   <IconButton icon={ChevronLeftIcon} onPress={router.back} />
 *   <IconButton icon={HeartIcon} variant="amber" />
 *   <IconButton icon={ShareIcon} variant="float" />   // over photography
 */

export type IconButtonVariant = "soft" | "surface" | "float" | "ink" | "amber";
export type IconButtonSize = "sm" | "md" | "lg";

/** Diameter, and the icon size that sits comfortably inside it. */
const SIZES: Record<IconButtonSize, { box: number; icon: number }> = {
  sm: { box: 36, icon: 18 },
  md: { box: 44, icon: 20 },
  lg: { box: 48, icon: 22 },
};

const VARIANTS: Record<
  IconButtonVariant,
  { background: string; icon: string; border?: string; shadow?: string }
> = {
  /** Default: quiet canvas disc on a white ground. */
  soft: { background: colors.canvas, icon: colors.ink },
  /** White disc with a hairline — for use on a canvas/tinted ground. */
  surface: { background: colors.white, icon: colors.ink, border: colors.line },
  /** White disc with elevation — floats over photography. */
  float: { background: colors.white, icon: colors.ink, shadow: shadows.L1 },
  /** Ink fill — the primary icon action. */
  ink: { background: colors.ink, icon: colors.white },
  /** Amber fill — accent moments (saved, verified). */
  amber: { background: colors.amber, icon: colors.white },
};

type IconComponent = React.ComponentType<{
  width?: number;
  height?: number;
  color?: string;
}>;

interface IconButtonProps {
  /** Icon component (not an element) — the button sizes and colours it. */
  icon: IconComponent;
  onPress?: (e: GestureResponderEvent) => void;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  disabled?: boolean;
  /** Required: icon-only controls have no visible text to announce. */
  accessibilityLabel: string;
  /** Overrides the variant's disc colour. Pass a token, not a literal. */
  backgroundColor?: string;
  /** Overrides the variant's icon colour — set it whenever you set the disc,
      so a dark background doesn't keep an ink glyph. */
  iconColor?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  icon: Icon,
  onPress,
  variant = "soft",
  size = "md",
  disabled = false,
  accessibilityLabel,
  backgroundColor,
  iconColor,
  style,
  testID,
}: IconButtonProps) {
  const { box, icon } = SIZES[size];
  const v = VARIANTS[variant];
  const glyph = iconColor ?? v.icon;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      // Circles are small targets — pad the touch area out to ~44pt minimum.
      hitSlop={Math.max(0, (44 - box) / 2) + 4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      testID={testID}
      className="items-center justify-center rounded-full p-4 bg-line/30"
    >
      <View pointerEvents="none">
        <Icon width={icon} height={icon} color={glyph} />
      </View>
    </Pressable>
  );
}
