import { Typography } from "@/components/ui/Typography";
import { renderSFSymbolIcon } from "@/lib/icon-mapper";
import React from "react";
import { View } from "react-native";

interface EarningsStatCardProps {
  label: string;
  amount: number;
  iconName: string;
  /** Category accent used for the icon chip. */
  accentColor: string;
  /** "emphasis" renders the dark espresso treatment (used for Total Earned). */
  variant?: "default" | "emphasis";
}

const formatAmount = (amount: number) =>
  `रु ${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Compact stat card sized for the 2×2 earnings overview grid (parent gives it
 * flex-1). The "emphasis" variant flips to the espresso surface so the
 * lifetime Total Earned cell stands out among the lighter category cards.
 */
export function EarningsStatCard({
  label,
  amount,
  iconName,
  accentColor,
  variant = "default",
}: EarningsStatCardProps) {
  const isEmphasis = variant === "emphasis";

  const surface = isEmphasis ? "#3B2F2F" : "#FFFFFF";
  const amountColor = isEmphasis ? "#FAF7F2" : "#3B2F2F";
  const labelColor = isEmphasis
    ? "rgba(250,247,242,0.6)"
    : "rgba(59,47,47,0.55)";
  const chipBg = isEmphasis ? "rgba(212,163,115,0.22)" : `${accentColor}1A`;
  const iconColor = isEmphasis ? "#D4A373" : accentColor;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: surface,
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: isEmphasis ? "transparent" : "rgba(59,47,47,0.06)",
        shadowColor: "#3B2F2F",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isEmphasis ? 0.18 : 0.05,
        shadowRadius: 8,
        elevation: isEmphasis ? 5 : 2,
      }}
    >
      {/* Icon chip */}
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          backgroundColor: chipBg,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 14,
        }}
      >
        {renderSFSymbolIcon(iconName, { size: 19, color: iconColor })}
      </View>

      {/* Amount */}
      <Typography
        variation="h4"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ color: amountColor, fontSize: 19 }}
      >
        {formatAmount(amount)}
      </Typography>

      {/* Label */}
      <Typography
        variation="caption"
        numberOfLines={1}
        style={{
          color: labelColor,
          letterSpacing: 0.8,
          textTransform: "uppercase",
          fontSize: 11,
          marginTop: 4,
        }}
      >
        {label}
      </Typography>
    </View>
  );
}
