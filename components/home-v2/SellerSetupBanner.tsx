import { ArrowUpRightIcon, PlusIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { colors } from "@/constants/tokens";

/**
 * Shown at the top of the seller dashboard when a signed-in user has not
 * completed seller onboarding (typically a "closet"/buyer user who toggled to
 * seller view). Routes into the deferred seller-setup flow.
 */
export const SellerSetupBanner: React.FC = () => {
  const router = useRouter();

  return (
    <View className="px-4 mt-2 mb-4">
      <TouchableOpacity
        onPress={() => router.push("/(auth)/signup-step4?mode=seller-setup")}
        activeOpacity={0.85}
        className="bg-white rounded-2xl p-4 flex-row items-center"
        style={{
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        <View className="w-12 h-12 rounded-xl items-center justify-center mr-4 bg-brand-beige">
          <PlusIcon width={22} height={22} color={colors.ink} />
        </View>
        <View className="flex-1">
          <Typography variation="label" style={{ fontSize: 14 }}>
            Start selling on Thriftverse
          </Typography>
          <Typography
            variation="body-sm"
            style={{ color: colors.inkSoft, fontSize: 12, marginTop: 2 }}
          >
            Set up your seller details to list items and get your store link.
          </Typography>
        </View>
        <ArrowUpRightIcon width={18} height={18} color={colors.amber} />
      </TouchableOpacity>
    </View>
  );
};
