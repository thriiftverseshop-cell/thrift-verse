import { Typography } from "@/components/ui/Typography";

import { getProductImageUrl } from "@/lib/storage-helpers";
import React from "react";
import { Image, TouchableOpacity, View } from "react-native";
import { BagIcon, ChevronRightIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

interface OrderItemCardProps {
  title: string;
  image: string | null;
  category: string;
  price: number;
  quantity: number;
  isLast?: boolean;
  onPress?: () => void;
}

export function OrderItemCard({
  title,
  image,
  category,
  price,
  quantity,
  isLast = false,
  onPress,
}: OrderItemCardProps) {
  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: alpha(colors.ink, 0.06),
      }}
    >
      {/* Product image */}
      {image ? (
        <Image
          source={{ uri: getProductImageUrl(image) }}
          style={{
            width: 76,
            height: 76,
            borderRadius: 12,
            backgroundColor: colors.canvasSunk,
          }}
          resizeMode="cover"
        />
      ) : (
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 12,
            backgroundColor: colors.canvasSunk,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <BagIcon width={28} height={28} color={colors.lineStrong} />
        </View>
      )}

      {/* Details */}
      <View style={{ flex: 1, justifyContent: "space-between", height: 76 }}>
        <View>
          <Typography variation="label" style={{ fontSize: 14, color: colors.ink }} numberOfLines={2}>
            {title}
          </Typography>
          {category ? (
            <Typography variation="caption" style={{ color: alpha(colors.ink, 0.5), fontSize: 12, marginTop: 3 }}>
              {category}
            </Typography>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Typography variation="label" style={{ fontSize: 16, color: colors.amber }}>
            Rs. {price.toLocaleString()}
          </Typography>
          <Typography variation="caption" style={{ color: alpha(colors.ink, 0.4), fontSize: 12 }}>
            Qty: {quantity}
          </Typography>
        </View>
      </View>

      {onPress && (
        <ChevronRightIcon width={13} height={13} color={colors.lineStrong} />
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}
