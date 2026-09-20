import React from "react";
import { View } from "react-native";
import { Typography } from "@/components/ui/Typography";
import { formatPrice } from "@/lib/validations/checkout";
import { colors } from "@/constants/tokens";

interface Props {
  /** The undiscounted courier fee for this method. */
  listFee: number;
  /** True when a live campaign covers it. */
  isFree: boolean;
}

/**
 * The delivery price on a delivery-method card. Under a free-delivery campaign
 * the buyer should see what they are NOT paying, so the list fee stays visible
 * and struck through next to a FREE badge — a bare "FREE" hides the size of the
 * saving, which is the whole point of running the campaign.
 */
export function DeliveryFeeTag({ listFee, isFree }: Props) {
  if (!isFree) {
    return (
      <Typography variation="body-sm" className="text-amber-700 font-semibold">
        +{formatPrice(listFee)}
      </Typography>
    );
  }

  return (
    <View style={{ alignItems: "flex-end", gap: 2 }}>
      <Typography
        variation="caption"
        style={{
          color: colors.inkFaint,
          textDecorationLine: "line-through",
        }}
      >
        {formatPrice(listFee)}
      </Typography>
      <View
        style={{
          backgroundColor: colors.success,
          borderRadius: 999,
          paddingHorizontal: 8,
          paddingVertical: 2,
        }}
      >
        <Typography
          variation="caption"
          style={{ color: colors.white, fontWeight: "700", fontSize: 11 }}
        >
          FREE
        </Typography>
      </View>
    </View>
  );
}
