import { ChevronRightIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { SalesChart } from "./SalesChart";
import { colors } from "@/constants/tokens";

interface SalesAnalyticsSectionProps {
  data: number[];
  labels: string[];
  totalAmount: number;
}

export const SalesAnalyticsSection: React.FC<SalesAnalyticsSectionProps> = ({
  data,
  labels,
  totalAmount,
}) => {
  const router = useRouter();

  return (
    <View className="mb-4">
      <View className="px-4 mb-3 flex-row items-center justify-between">
        <Typography variation="label" style={{ fontSize: 15 }}>
          Sales Analytics
        </Typography>
        <TouchableOpacity
          onPress={() => router.push("/analytics" as never)}
          className="flex-row items-center"
        >
          <Typography variation="body-sm" style={{ color: colors.inkSoft, fontSize: 13 }}>
            View All
          </Typography>
          <ChevronRightIcon
            width={14}
            height={14}
            color={colors.inkSoft}
            style={{ marginLeft: 4 }}
          />
        </TouchableOpacity>
      </View>
      <SalesChart
        data={data}
        labels={labels}
        title="Weekly Revenue"
        totalAmount={totalAmount}
      />
    </View>
  );
};
