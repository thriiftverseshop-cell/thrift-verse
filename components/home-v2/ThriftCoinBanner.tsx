import { ChevronRightIcon, SparklesIcon } from "@/components/icons";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Typography } from "@/components/ui/Typography";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";

/** Blog post explaining how ThriftCoin is earned and spent. */
const THRIFTCOIN_LEARN_MORE_URL = "https://www.thriftverse.shop/blog/thrift-coin";

/**
 * Dashboard Thrift Coin balance card, shown just below the greeting in buyer
 * view only (it's a buyer-side perk; the home screen hides it in seller view).
 * Tapping opens the Thrift Coin top-up screen. Reads the owner's balance from the
 * profile; renders nothing for guests. The full premium balance card
 * (ThriftCoinCard) still lives on the Earnings tab.
 */
export const ThriftCoinBanner: React.FC = () => {
  const router = useRouter();
  const userId = useAppSelector((state) => state.auth.user?.id);
  const balance = useAppSelector(
    (state) => state.profile.profile?.thriftcoin ?? 0,
  );

  if (!userId) return null;

  return (
    <View className="px-5 pt-1 pb-2">
      <TouchableOpacity
        onPress={() => router.push("/thriftcoin/buy" as never)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`Thrift Coin balance ${balance}`}
        className="flex-row items-center bg-white rounded-2xl px-4 py-3.5"
        style={{
          borderWidth: 1,
          borderColor: "rgba(59,47,47,0.05)",
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          elevation: 2,
        }}
      >
        {/* Coin medallion */}
        <View
          className="items-center justify-center mr-3"
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: "#D4A373",
          }}
        >
          <SparklesIcon width={22} height={22} color="#3B2F2F" />
        </View>

        <View className="flex-1">
          <View className="flex-row items-center" style={{ gap: 5 }}>
            <Typography
              variation="caption"
              className="text-brand-tan font-sans-bold uppercase"
              style={{ letterSpacing: 1 }}
            >
              Thrift Coin
            </Typography>
            <InfoTooltip
              title="Thrift Coin"
              description="Earn coins on every order and use them to purchase products directly."
              learnMoreUrl={THRIFTCOIN_LEARN_MORE_URL}
              size={18}
              iconColor="#D4A373"
              chipBg="rgba(212,163,115,0.18)"
              accessibilityLabel="What is Thrift Coin?"
            />
          </View>
          <View className="flex-row items-end gap-1">
            <Typography
              variation="h3"
              className="text-brand-espresso font-folito-bold"
              style={{ lineHeight: 26 }}
            >
              {balance.toLocaleString()}
            </Typography>
            <Typography
              variation="body-sm"
              className="text-slate-400"
              style={{ marginBottom: 2 }}
            >
              coins
            </Typography>
          </View>
        </View>

          <View className="flex-row items-center">
            <Typography
              variation="body-sm"
              className="text-brand-tan font-sans-semibold mr-1"
            >
              Top up
            </Typography>
            <ChevronRightIcon width={16} height={16} color="#D4A373" />
          </View>
      </TouchableOpacity>
    </View>
  );
};

export default ThriftCoinBanner;
