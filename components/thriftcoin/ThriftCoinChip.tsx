import { SparklesIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";

/**
 * Compact ThriftCoin balance pill for the dashboard header. Tapping it opens the
 * ThriftCoin top-up screen. Reads the owner's balance from the profile; renders
 * nothing for guests (no balance to show). The full premium balance card
 * (ThriftCoinCard) still lives on the Earnings tab.
 */
export const ThriftCoinChip: React.FC = () => {
  const router = useRouter();
  const userId = useAppSelector((state) => state.auth.user?.id);
  const balance = useAppSelector((state) => state.profile.profile?.thriftcoin ?? 0);

  if (!userId) return null;

  return (
    <TouchableOpacity
      onPress={() => router.push("/thriftcoin/buy" as never)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`ThriftCoin balance ${balance}`}
      className="flex-row items-center rounded-2xl bg-white mr-2"
      style={{
        paddingLeft: 5,
        paddingRight: 10,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: "rgba(59,47,47,0.05)",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
      }}
    >
      <View
        className="items-center justify-center mr-1.5"
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: "#D4A373",
        }}
      >
        <SparklesIcon width={15} height={15} color="#3B2F2F" />
      </View>
      <Typography
        variation="label"
        style={{ color: "#3B2F2F", fontSize: 13, fontWeight: "700" }}
      >
        {balance.toLocaleString()}
      </Typography>
    </TouchableOpacity>
  );
};

export default ThriftCoinChip;
