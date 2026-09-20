import { Typography } from "@/components/ui/Typography";

import { getProfileImageUrl } from "@/lib/storage-helpers";
import { Profile } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React from "react";
import { Image, TouchableOpacity, View } from "react-native";
import { GearIcon } from "@/components/icons";
import { colors } from "@/constants/tokens";

interface DashboardHeaderProps {
  profile: Profile | null;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  profile,
}) => {
  const router = useRouter();

  return (
    <View className="px-4 pt-4 pb-2">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center">
          {profile?.profile_image ? (
            <Image
              source={{ uri: getProfileImageUrl(profile.profile_image) }}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colors.canvasSunk,
              }}
            />
          ) : (
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colors.ink,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Typography variation="label" style={{ color: colors.white, fontSize: 18 }}>
                {profile?.name?.charAt(0)?.toUpperCase() || "U"}
              </Typography>
            </View>
          )}
          <View className="ml-3">
            <Typography variation="body-sm" style={{ color: colors.inkSoft, fontSize: 13 }}>
              Welcome back,
            </Typography>
            <Typography variation="h2" style={{ fontSize: 18 }}>
              {profile?.name?.split(" ")[0] || "User"}
            </Typography>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => router.push("/settings")}
          className="w-10 h-10 rounded-full bg-white items-center justify-center"
          style={{
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.06,
            shadowRadius: 4,
            elevation: 2,
          }}
        >
          <GearIcon width={20} height={20} color={colors.inkSoft} />
        </TouchableOpacity>
      </View>
    </View>
  );
};
