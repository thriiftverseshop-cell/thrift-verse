import { ChevronRightIcon } from "@/components/icons";
import TrendingUpIcon from "@/components/icons/TrendingUpIcon";
import { Typography } from "@/components/ui/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { WeeklyBarChart } from "./WeeklyBarChart";
import { alpha, colors } from "@/constants/tokens";

interface WeeklyPerformanceCardProps {
  data: number[];
  labels?: string[];
  highlightIndex?: number;
  growthPercent?: number; // e.g., 12 for +12%
}

export const WeeklyPerformanceCard: React.FC<WeeklyPerformanceCardProps> = ({
  data,
  labels,
  highlightIndex,
  growthPercent = 0,
}) => {
  const isPositive = growthPercent >= 0;
  const sign = isPositive ? "+" : "";
  const router = useRouter();

  return (
    <View className="mx-5 mt-5">
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => router.push("/performance" as any)}
        className="bg-white p-5 rounded-2xl"
        style={{
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          elevation: 3,
          borderWidth: 1,
          borderColor: alpha(colors.ink, 0.05),
        }}
      >
        <View className="flex-row items-center justify-between mb-6">
          <Typography variation="h5" style={{ fontSize: 16, color: colors.ink }}>
            Weekly Performance
          </Typography>
          <View className="flex-row items-center" style={{ gap: 8 }}>
            <View className="flex-row items-center" style={{ gap: 4 }}>
              <TrendingUpIcon width={14} height={14} color={colors.amber} />
              <Typography
                variation="label"
                style={{ fontSize: 12, fontWeight: "700", color: colors.amber }}
              >
                {sign}
                {growthPercent}%
              </Typography>
            </View>
            <ChevronRightIcon
              width={14}
              height={14}
              color={alpha(colors.ink, 0.3)}
            />
          </View>
        </View>

        <WeeklyBarChart
          data={data}
          labels={labels}
          highlightIndex={highlightIndex}
        />
      </TouchableOpacity>
    </View>
  );
};
