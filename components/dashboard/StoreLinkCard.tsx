import { Typography } from "@/components/ui/Typography";
import React from "react";
import { Linking, TouchableOpacity, View } from "react-native";
import { ArrowUpRightIcon, LinkIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

interface StoreLinkCardProps {
  storeUsername: string;
}

export const StoreLinkCard: React.FC<StoreLinkCardProps> = ({
  storeUsername,
}) => {
  const storeUrl = `https://${storeUsername}.thriftverse.shop/`;

  const handleOpenStore = () => {
    Linking.openURL(storeUrl);
  };

  return (
    <View className="px-4 mb-4 mt-2">
      <TouchableOpacity
        onPress={handleOpenStore}
        activeOpacity={0.8}
        className="bg-white rounded-2xl p-4 flex-row items-center"
        style={{
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        <View
          className="w-12 h-12 rounded-xl items-center justify-center mr-4"
          style={{ backgroundColor: alpha(colors.success, 0.1) }}
        >
          <LinkIcon width={22} height={22} color={colors.success} />
        </View>
        <View className="flex-1">
          <Typography variation="label" style={{ fontSize: 14 }}>
            Your Store Link
          </Typography>
          <Typography
            variation="body-sm"
            style={{ color: colors.inkSoft, fontSize: 12, marginTop: 2 }}
            numberOfLines={1}
          >
            {storeUsername}.thriftverse.shop
          </Typography>
        </View>
        <ArrowUpRightIcon width={18} height={18} color={colors.success} />
      </TouchableOpacity>
    </View>
  );
};
