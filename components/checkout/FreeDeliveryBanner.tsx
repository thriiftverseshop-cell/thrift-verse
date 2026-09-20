import { ShippingBoxIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { formatPrice } from "@/lib/validations/checkout";
import { alpha, colors } from "@/constants/tokens";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { View } from "react-native";

/**
 * Announces the running free-delivery campaign, or renders nothing when there
 * isn't one.
 *
 * Deliberately not a button: a campaign is automatic and platform-wide, so
 * there is no code to copy and nowhere useful to send the buyer — it applies to
 * whatever they were already going to buy. It exists to say the offer is on.
 *
 * The subtitle is derived rather than free text so the promise always matches
 * what checkout will actually do. The admin's `description` is used when set,
 * but the conditions (minimum order, covered methods) are always spelled out
 * from the campaign's own fields.
 */
export const FreeDeliveryBanner: React.FC<{ className?: string }> = ({
  className = "px-5 pt-1 pb-2",
}) => {
  const { campaign } = useFreeDeliveryCampaign();

  if (!campaign) return null;

  // "home" + "branch" is every method we offer, so naming them adds nothing.
  const bothMethods = campaign.deliveryMethods.length > 1;
  const methodText = bothMethods
    ? ""
    : campaign.deliveryMethods[0] === "home"
      ? " on home delivery"
      : " on branch pickup";

  const minText =
    campaign.minOrderAmount != null
      ? ` on orders over ${formatPrice(campaign.minOrderAmount)}`
      : "";

  const conditions = `Free delivery${methodText}${minText}.`;

  return (
    <View className={className}>
      <LinearGradient
        colors={[colors.inkLift, colors.ink, colors.inkDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 16,
          paddingHorizontal: 16,
          paddingVertical: 14,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.2,
          shadowRadius: 10,
          elevation: 5,
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -38,
            right: -28,
            width: 120,
            height: 120,
            borderRadius: 60,
            backgroundColor: alpha(colors.success, 0.12),
          }}
        />

        <View
          className="items-center justify-center mr-3"
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: colors.success,
            borderWidth: 2,
            borderColor: alpha(colors.canvas, 0.18),
          }}
        >
          <ShippingBoxIcon width={22} height={22} color={colors.white} />
        </View>

        <View className="flex-1">
          <Typography
            variation="caption"
            className="text-brand-tan font-sans-bold uppercase"
            style={{ letterSpacing: 1 }}
          >
            {campaign.name}
          </Typography>
          <Typography
            variation="body-sm"
            className="text-brand-off-white font-sans-semibold"
          >
            {conditions}
          </Typography>
          {campaign.description ? (
            <Typography
              variation="caption"
              className="text-brand-off-white/60"
              style={{ marginTop: 2 }}
            >
              {campaign.description}
            </Typography>
          ) : null}
        </View>
      </LinearGradient>
    </View>
  );
};

export default FreeDeliveryBanner;
