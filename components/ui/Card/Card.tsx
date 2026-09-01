import React from "react";
import { View, ViewProps } from "react-native";
import { shadows } from "@/constants/theme";

export type CardVariant = "elevated" | "outlined" | "flat";

interface CardProps extends ViewProps {
  variant?: CardVariant;
  children: React.ReactNode;
  className?: string;
}

/**
 * Card — design system v2.1
 *
 * White ground, 18px corners. Depth comes from a 1px hairline and spacing,
 * not shadows: `outlined` is the house style. `elevated` keeps the L1
 * elevation for surfaces that genuinely float (docked bars, popovers).
 */
function getCardStyles(variant: CardVariant): string {
  const base = "rounded-card p-4 bg-white";

  switch (variant) {
    case "flat":
      return base;
    case "elevated":
      return base;
    case "outlined":
    default:
      return `${base} border border-line`;
  }
}

export function Card({
  variant = "outlined",
  children,
  className,
  style,
  ...props
}: CardProps) {
  const variantClass = getCardStyles(variant);
  const containerClass = className
    ? `${variantClass} ${className}`
    : variantClass;

  return (
    <View
      className={containerClass}
      style={
        variant === "elevated" ? [{ boxShadow: shadows.L1 }, style] : style
      }
      {...props}
    >
      {children}
    </View>
  );
}
