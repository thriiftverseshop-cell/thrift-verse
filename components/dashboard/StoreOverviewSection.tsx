import { useRouter } from "expo-router";
import { Typography } from "@/components/ui/Typography";
import React from "react";
import { View } from "react-native";
import { DashboardStatCard } from "./DashboardStatCard";
import { alpha, colors } from "@/constants/tokens";

interface StoreOverviewSectionProps {
  totalOrders: number;
  totalProducts: number;
  availableProducts: number;
  pendingOrders: number;
  outOfStock: number;
}

export const StoreOverviewSection: React.FC<StoreOverviewSectionProps> = ({
  totalOrders,
  totalProducts,
  availableProducts,
  pendingOrders,
  outOfStock,
}) => {
  const router = useRouter();

  return (
    <View className="px-4 mb-4">
      <Typography variation="label" style={{ fontSize: 15, marginBottom: 12 }}>
        Store Overview
      </Typography>
      <View className="flex-row flex-wrap" style={{ gap: 12 }}>
        <View style={{ width: "48%" }}>
          <DashboardStatCard
            title="Total Orders"
            value={totalOrders}
            icon="bag.fill"
            iconColor={colors.info}
            iconBgColor={alpha(colors.info, 0.1)}
            onPress={() => router.push("/(tabs)/orders")}
          />
        </View>
        <View style={{ width: "48%" }}>
          <DashboardStatCard
            title="Available Products"
            value={availableProducts}
            icon="shippingbox.fill"
            iconColor={colors.refund}
            iconBgColor={alpha(colors.refund, 0.1)}
            onPress={() => router.push("/(tabs)/my-products?filter=available" as never)}
          />
        </View>
        <View style={{ width: "48%" }}>
          <DashboardStatCard
            title="Pending Orders"
            value={pendingOrders}
            icon="clock.fill"
            iconColor={colors.warning}
            iconBgColor={alpha(colors.warning, 0.1)}
            onPress={() => router.push("/(tabs)/orders?filter=pending")}
          />
        </View>
        <View style={{ width: "48%" }}>
          <DashboardStatCard
            title="Out of Stock"
            value={outOfStock}
            icon="exclamationmark.triangle.fill"
            iconColor={colors.error}
            iconBgColor={alpha(colors.error, 0.1)}
            onPress={() =>
              router.push("/(tabs)/my-products?filter=out_of_stock" as never)
            }
          />
        </View>
      </View>
    </View>
  );
};
