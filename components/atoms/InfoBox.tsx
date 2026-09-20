import { IIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography/Typography";
import React from "react";
import { View, ViewProps } from "react-native";
import { colors } from "@/constants/tokens";

interface InfoBoxProps extends ViewProps {
  message: string;
  type?: "info" | "success" | "warning" | "error" | "secondary";
  showIcon?: boolean;
}

/**
 * Every variant is the same shape: the palest step of a status ramp as the
 * ground, that ramp's own border, and its `*Text` step for icon + copy so the
 * text clears 4.5:1 on the tint.
 *
 * Ground and border are token CLASSES (never raw values) — an earlier version
 * returned an rgba() string for one variant, which the render then interpolated
 * into className, producing an unparseable class and a variant with no
 * background at all.
 */
const VARIANTS = {
  error: {
    bg: "bg-status-error-surface",
    border: "border-status-error-border",
    color: colors.errorText,
  },
  success: {
    bg: "bg-status-success-surface",
    border: "border-status-success-border",
    color: colors.successText,
  },
  warning: {
    bg: "bg-status-warning-surface",
    border: "border-status-warning-border",
    color: colors.warningText,
  },
  info: {
    bg: "bg-status-info-surface",
    border: "border-status-info-border",
    color: colors.infoText,
  },
  // The warm brand wash — a tan-wash ground with an amber hairline.
  secondary: {
    bg: "bg-tanwash",
    border: "border-brand-amber/30",
    color: colors.caramel,
  },
} as const;

export const InfoBox: React.FC<InfoBoxProps> = ({
  message,
  type = "info",
  showIcon = true,
  className,
  ...props
}) => {
  const variant = VARIANTS[type] ?? VARIANTS.info;

  return (
    <View
      className={`flex-row items-start rounded-card px-4 py-3 border ${variant.bg} ${variant.border} ${className || ""}`}
      {...props}
    >
      {showIcon && (
        <View style={{ marginRight: 12, marginTop: 2 }}>
          <IIcon width={20} height={20} color={variant.color} />
        </View>
      )}
      <Typography
        variation="body-sm"
        className="flex-1 font-sans-regular"
        style={{ color: variant.color }}
      >
        {message}
      </Typography>
    </View>
  );
};
