import { ChevronRightIcon, CoinsIcon } from "@/components/icons";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Typography } from "@/components/ui/Typography";
import { useAppSelector } from "@/store/hooks";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

/** Blog post explaining how ThriftCoin is earned and spent. */
const THRIFTCOIN_LEARN_MORE_URL = "https://www.thriftverse.shop/blog/thrift-coin";

/**
 * Dashboard Thrift Coin balance card, shown just below the greeting in buyer
 * view only (it's a buyer-side perk; the home screen hides it in seller view).
 * Tapping opens the Thrift Coin top-up screen. Reads the owner's balance from the
 * profile; renders nothing for guests. Styled to match the premium espresso
 * ThriftCoinCard on the Earnings tab, in a compact banner layout.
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
      >
        <LinearGradient
          colors={[colors.inkLift, colors.ink, colors.inkDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 16,
            paddingHorizontal: 16,
            paddingVertical: 14,
            overflow: "hidden",
            flexDirection: "row",
            alignItems: "center",
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 10,
            elevation: 5,
          }}
        >
          {/* Decorative ring (right glow) */}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: -38,
              right: -28,
              width: 120,
              height: 120,
              borderRadius: 60,
              backgroundColor: alpha(colors.amber, 0.10),
            }}
          />

          {/* Coin medallion */}
          <View
            className="items-center justify-center mr-3"
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: colors.amber,
              borderWidth: 2,
              borderColor: alpha(colors.canvas, 0.18),
            }}
          >
            <CoinsIcon width={22} height={22} color={colors.ink} />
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
                iconColor={colors.amber}
                chipBg={alpha(colors.amber, 0.18)}
                accessibilityLabel="What is Thrift Coin?"
              />
            </View>
            <View className="flex-row items-end gap-1">
              <Typography
                variation="h3"
                className="text-brand-off-white font-sans-bold"
                style={{ lineHeight: 26 }}
              >
                {balance.toLocaleString()}
              </Typography>
              <Typography
                variation="body-sm"
                className="text-brand-off-white/55"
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
            <ChevronRightIcon width={16} height={16} color={colors.amber} />
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
};

export default ThriftCoinBanner;
