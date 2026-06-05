import { SparklesIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { View } from "react-native";

interface ThriftCoinCardProps {
  /** The owner's current ThriftCoin balance. */
  balance: number;
}

/**
 * ThriftCoin reward card — the owner's reward balance, shown on the private
 * Earnings tab (never on the public store view).
 *
 * Designed as a premium "membership card": a warm espresso gradient with a
 * tan coin medallion and a soft decorative ring, so the reward balance reads
 * as something earned and special rather than a plain stat. The balance is
 * branded as "ThriftCoin" — never labelled as generic points.
 */
export function ThriftCoinCard({ balance }: ThriftCoinCardProps) {
  return (
    <LinearGradient
      colors={["#4A3B36", "#3B2F2F", "#2C2220"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        borderRadius: 24,
        padding: 20,
        overflow: "hidden",
        shadowColor: "#3B2F2F",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 14,
        elevation: 8,
      }}
    >
      {/* Decorative rings (top-right glow) */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: -46,
          right: -36,
          width: 150,
          height: 150,
          borderRadius: 75,
          backgroundColor: "rgba(212,163,115,0.10)",
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: -12,
          right: 8,
          width: 84,
          height: 84,
          borderRadius: 42,
          backgroundColor: "rgba(212,163,115,0.08)",
        }}
      />

      <View className="flex-row items-center justify-between">
        {/* Left: brand + balance */}
        <View className="flex-1">
          <Typography
            variation="caption"
            className="text-brand-tan font-sans-bold uppercase tracking-widest"
          >
            Thrift coin
          </Typography>

          <View className="flex-row items-end gap-1.5 mt-1.5">
            <Typography
              variation="h1"
              className="text-brand-off-white font-folito-bold"
              style={{ lineHeight: 38 }}
            >
              {balance.toLocaleString()}
            </Typography>
            <Typography
              variation="body-sm"
              className="text-brand-off-white/55 font-sans-semibold"
              style={{ marginBottom: 5 }}
            >
              Thrift coin
            </Typography>
          </View>

          <Typography
            variation="caption"
            className="text-brand-off-white/55 mt-1"
          >
            Earned across your Thriftverse orders
          </Typography>
        </View>

        {/* Right: coin medallion */}
        <View
          className="items-center justify-center"
          style={{
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: "#D4A373",
            borderWidth: 3,
            borderColor: "rgba(250,247,242,0.18)",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.2,
            shadowRadius: 6,
          }}
        >
          <SparklesIcon width={28} height={28} color="#3B2F2F" />
        </View>
      </View>
    </LinearGradient>
  );
}
