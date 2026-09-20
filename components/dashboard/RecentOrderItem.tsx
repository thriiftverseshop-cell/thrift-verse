import { BagIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { renderSFSymbolIcon } from "@/lib/icon-mapper";
import { getProductImageUrl } from "@/lib/storage-helpers";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import React from "react";
import { Image, TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

dayjs.extend(relativeTime);

interface RecentOrderItemProps {
  order: {
    id: string;
    buyer_name: string;
    amount: number; // Total amount
    earnings: number; // Store owner earnings (amount - shipping_fee)
    shipping_fee: number;
    status: string;
    created_at: string;
    product?: {
      id: string;
      title: string;
      cover_image: string;
    } | null;
  };
  onPress?: () => void;
}

const statusConfig: Record<
  string,
  { color: string; bgColor: string; icon: string }
> = {
  pending: {
    color: colors.warning,
    bgColor: alpha(colors.warning, 0.1),
    icon: "clock.fill",
  },
  completed: {
    color: colors.success,
    bgColor: alpha(colors.success, 0.1),
    icon: "checkmark.circle.fill",
  },
  cancelled: {
    color: colors.error,
    bgColor: alpha(colors.error, 0.1),
    icon: "xmark.circle.fill",
  },
  refunded: {
    color: colors.refund,
    bgColor: alpha(colors.refund, 0.1),
    icon: "arrow.uturn.backward.circle.fill",
  },
};

export const RecentOrderItem: React.FC<RecentOrderItemProps> = ({
  order,
  onPress,
}) => {
  const config = statusConfig[order.status] || statusConfig.pending;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className="flex-row items-center py-3 px-4"
    >
      {/* Product Image */}
      <View
        className="w-12 h-12 rounded-xl overflow-hidden mr-3"
        style={{ backgroundColor: colors.canvasSunk }}
      >
        {order.product?.cover_image ? (
          <Image
            source={{ uri: getProductImageUrl(order.product.cover_image) }}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
          />
        ) : (
          <View className="flex-1 items-center justify-center">
            <BagIcon width={20} height={20} color={colors.inkFaint} />
          </View>
        )}
      </View>

      {/* Order Info */}
      <View className="flex-1">
        <Typography variation="label" style={{ fontSize: 14 }} numberOfLines={1}>
          {order.product?.title || "Product"}
        </Typography>
        <View className="flex-row items-center mt-1">
          <Typography variation="caption" style={{ color: colors.inkSoft }}>
            {order.buyer_name}
          </Typography>
          <View
            className="w-1 h-1 rounded-full mx-2"
            style={{ backgroundColor: colors.lineStrong }}
          />
          <Typography variation="caption" style={{ color: colors.inkFaint }}>
            {dayjs(order.created_at).fromNow()}
          </Typography>
        </View>
      </View>

      {/* Earnings & Status */}
      <View className="items-end">
        <Typography variation="label" style={{ fontSize: 14, color: colors.success }}>
          Rs. {order.earnings.toLocaleString()}
        </Typography>
        <View
          className="flex-row items-center px-2 py-0.5 rounded-full mt-1"
          style={{ backgroundColor: config.bgColor }}
        >
          {renderSFSymbolIcon(config.icon, { size: 10, color: config.color })}
          <Typography
            variation="body-sm"
            style={{ color: config.color, fontSize: 10, marginLeft: 3 }}
          >
            {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
          </Typography>
        </View>
      </View>
    </TouchableOpacity>
  );
};
