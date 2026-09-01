import { Typography } from "@/components/ui/Typography";
import { RecentOrderItem } from "./RecentOrderItem";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { BagIcon, ChevronRightIcon } from "@/components/icons";
import { colors } from "@/constants/tokens";

interface OrderData {
  id: string;
  buyer_name: string;
  amount: number;
  earnings: number;
  shipping_fee: number;
  status: string;
  created_at: string;
  product?: {
    id: string;
    title: string;
    cover_image: string;
  } | null;
}

interface RecentOrdersSectionProps {
  orders: OrderData[];
}

export const RecentOrdersSection: React.FC<RecentOrdersSectionProps> = ({
  orders,
}) => {
  const router = useRouter();

  return (
    <View className="px-4 mb-4">
      <View className="flex-row items-center justify-between mb-3">
        <Typography variation="label" style={{ fontSize: 15 }}>
          Recent Orders
        </Typography>
        <TouchableOpacity
          onPress={() => router.push("/(tabs)/orders")}
          className="flex-row items-center"
        >
          <Typography variation="body-sm" style={{ color: colors.inkSoft, fontSize: 13 }}>
            View All
          </Typography>
          <ChevronRightIcon width={14} height={14} color={colors.inkSoft} style={{ marginLeft: 4 }} />
        </TouchableOpacity>
      </View>

      <View
        className="bg-white rounded-2xl overflow-hidden"
        style={{
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        {orders.length > 0 ? (
          orders.map((order, index) => (
            <View key={order.id}>
              <RecentOrderItem
                order={order}
                onPress={() => router.push(`/order/${order.id}` as any)}
              />
              {index < orders.length - 1 && (
                <View className="h-px bg-canvas-sunk ml-[68px]" />
              )}
            </View>
          ))
        ) : (
          <View className="py-12 items-center">
            <View
              className="w-16 h-16 rounded-full items-center justify-center mb-4"
              style={{ backgroundColor: colors.canvasSunk }}
            >
              <BagIcon width={28} height={28} color={colors.inkFaint} />
            </View>
            <Typography variation="label" style={{ color: colors.inkSoft, fontSize: 14 }}>
              No orders yet
            </Typography>
            <Typography
              variation="body-sm"
              style={{ color: colors.inkFaint, fontSize: 13, marginTop: 4 }}
            >
              Orders will appear here
            </Typography>
          </View>
        )}
      </View>
    </View>
  );
};
