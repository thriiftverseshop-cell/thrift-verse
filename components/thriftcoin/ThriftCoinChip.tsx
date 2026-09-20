import { CoinsIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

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
      accessibilityLabel={`Thrift Coin balance ${balance}`}
      className="flex-row items-center rounded-full border border-line bg-white mr-2"
      style={{
        paddingLeft: 5,
        paddingRight: 10,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: alpha(colors.ink, 0.05),
        shadowColor: colors.ink,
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
          backgroundColor: colors.amber,
        }}
      >
        <CoinsIcon width={15} height={15} color={colors.ink} />
      </View>
      <Typography
        variation="label"
        style={{ color: colors.ink, fontSize: 13, fontWeight: "700" }}
      >
        {balance.toLocaleString()}
      </Typography>
    </TouchableOpacity>
  );
};

export default ThriftCoinChip;
