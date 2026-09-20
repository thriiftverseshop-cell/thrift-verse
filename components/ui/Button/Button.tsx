import React from "react";
import {
  ActivityIndicator,
  StyleProp,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { palette } from "@/constants/theme";
import Typography from "../Typography";

export type ButtonVariant = "primary" | "secondary" | "accent" | "tertiary";
/**
 * Design system v2.1.1 control sizes:
 *   hero    48  hero + docked bars (PDP buy bar)
 *   large   46  primary button (default)
 *   compact 44  secondary
 *   small   36  inline / small
 */
export type ButtonSize = "hero" | "large" | "compact" | "small";

interface ButtonProps {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  onPress?: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
  textClassName?: string;
  fullWidth?: boolean;
  testID?: string;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  /** @deprecated v2.1 buttons carry no shadow — depth is borders + spacing. */
  noShadow?: boolean;
}

interface ButtonStyles {
  container: string;
  text: string;
  indicator: string;
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  hero: "h-control-hero px-6",
  large: "h-control px-6",
  compact: "h-control-sm px-5",
  small: "h-control-xs px-4",
};

function getButtonStyles(
  variant: ButtonVariant,
  size: ButtonSize,
  fullWidth: boolean,
  disabled: boolean,
): ButtonStyles {
  // fullWidth=true keeps the pre-v2.1 behaviour (parent decides width).
  const widthClass = fullWidth ? "" : "self-start";
  // Pill radius for every control; no shadow.
  const baseStyles = `flex-row items-center justify-center rounded-full ${SIZE_CLASS[size]} ${widthClass}`;

  switch (variant) {
    // Quiet fill — canvas ground, ink label
    case "tertiary":
      return {
        container: `${baseStyles} ${disabled ? "bg-canvas opacity-50" : "bg-canvas"} active:opacity-70`,
        text: "text-ink",
        indicator: palette.ink,
      };

    // Outline — 1px ink hairline, transparent ground
    case "secondary":
      return {
        container: `${baseStyles} border-[1.5px] ${disabled ? "border-line-strong" : "border-ink"} bg-transparent active:opacity-80`,
        text: disabled ? "text-ink-faint" : "text-ink",
        indicator: palette.ink,
      };

    // Amber fill — accent moments only (amber is a fill, never text)
    case "accent":
      return {
        container: `${baseStyles} ${disabled ? "bg-brand-amber/40" : "bg-brand-amber"} active:opacity-90`,
        text: "text-white",
        indicator: palette.surface,
      };

    // Ink fill — the default action
    case "primary":
    default:
      return {
        container: `${baseStyles} ${disabled ? "bg-ink/30" : "bg-ink"} active:opacity-90`,
        text: "text-white",
        indicator: palette.surface,
      };
  }
}

/**
 * Button — design system v2.1
 * Variants: primary (ink fill) | secondary (ink outline) | accent (amber fill) | tertiary (canvas fill)
 * Sizes: hero (48) | large (46, default) | compact (44) | small (36)
 *
 * Usage:
 * <Button label="Buy now" size="hero" onPress={() => {}} />
 * <Button label="Skip" variant="secondary" size="compact" />
 * <Button label="View" variant="accent" icon={<Icon />} />
 */
export function Button({
  label,
  variant = "primary",
  size = "large",
  onPress,
  isLoading = false,
  disabled = false,
  style,
  className = "",
  textClassName = "",
  fullWidth = true,
  testID,
  icon,
  iconPosition = "left",
}: ButtonProps) {
  const styles = getButtonStyles(variant, size, fullWidth, disabled);
  const containerClass = className || styles.container;
  const textClass = textClassName || styles.text;

  return (
    <TouchableOpacity
      className={containerClass}
      style={style}
      onPress={onPress}
      disabled={disabled || isLoading}
      activeOpacity={0.9}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || isLoading, busy: isLoading }}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={styles.indicator} />
      ) : (
        <View className="flex-row items-center justify-center gap-4">
          {icon && iconPosition === "left" && (
            <View className="h-5 w-5 items-center justify-center flex-shrink-0">
              {icon}
            </View>
          )}
          <Typography
            className={textClass}
            variation={
              size === "hero" || size === "large" ? "button-lg" : "button"
            }
            numberOfLines={1}
            allowFontScaling={false}
          >
            {label}
          </Typography>
          {icon && iconPosition === "right" && (
            <View className="h-5 w-5 items-center justify-center flex-shrink-0">
              {icon}
            </View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}
