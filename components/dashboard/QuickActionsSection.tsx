import { useRouter } from "expo-router";
import { Typography } from "@/components/ui/Typography";
import React from "react";
import { Linking, View } from "react-native";
import { QuickActionButton } from "./QuickActionButton";
import { alpha, colors } from "@/constants/tokens";

interface QuickActionsSectionProps {
  storeUsername?: string;
  pendingOrdersBadge: number;
}

export const QuickActionsSection: React.FC<QuickActionsSectionProps> = ({
  storeUsername,
  pendingOrdersBadge,
}) => {
  const router = useRouter();

  return (
    <View className="px-4 mb-4">
      <Typography variation="label" style={{ fontSize: 15, marginBottom: 12 }}>
        Quick Actions
      </Typography>
      <View
        className="flex-row justify-between bg-white rounded-2xl py-4 px-2"
        style={{
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        <QuickActionButton
          icon="plus.circle.fill"
          label="Add Product"
          iconColor={colors.ink}
          iconBgColor={colors.canvasSunk}
          onPress={() => router.push("/(tabs)/product")}
        />
        <QuickActionButton
          icon="bag.fill"
          label="Orders"
          iconColor={colors.info}
          iconBgColor={alpha(colors.info, 0.1)}
          onPress={() => router.push("/(tabs)/orders")}
          badge={pendingOrdersBadge}
        />
        <QuickActionButton
          icon="shippingbox.fill"
          label="Products"
          iconColor={colors.refund}
          iconBgColor={alpha(colors.refund, 0.1)}
          onPress={() => router.push("/(tabs)/my-products" as never)}
        />
        <QuickActionButton
          icon="storefront.fill"
          label="My Store"
          iconColor={colors.success}
          iconBgColor={alpha(colors.success, 0.1)}
          onPress={() =>
            storeUsername &&
            Linking.openURL(`https://${storeUsername}.thriftverse.shop/`)
          }
        />
      </View>
    </View>
  );
};
