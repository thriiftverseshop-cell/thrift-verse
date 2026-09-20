import { Typography } from "@/components/ui/Typography";
import React from "react";
import { Dimensions, View } from "react-native";
import { LineChart } from "react-native-chart-kit";
import { alpha, colors } from "@/constants/tokens";

interface SalesChartProps {
  data: number[];
  labels: string[];
  title: string;
  totalAmount: number;
}

const screenWidth = Dimensions.get("window").width;

export const SalesChart: React.FC<SalesChartProps> = ({
  data,
  labels,
  title,
  totalAmount,
}) => {
  // Ensure we have at least some data
  const chartData = data.length > 0 ? data : [0, 0, 0, 0, 0, 0, 0];
  const chartLabels = labels.length > 0 ? labels : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <View
      className="bg-white rounded-2xl p-4 mx-4"
      style={{
        shadowColor: colors.ink,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <View className="flex-row items-center justify-between mb-4">
        <View>
          <Typography variation="body-sm" style={{ color: colors.inkSoft, fontSize: 13 }}>
            {title}
          </Typography>
          <Typography variation="h2" style={{ fontSize: 24, marginTop: 4 }}>
            Rs. {totalAmount.toLocaleString()}
          </Typography>
        </View>
        <View
          className="px-3 py-1.5 rounded-full"
          style={{ backgroundColor: alpha(colors.info, 0.1) }}
        >
          <Typography variation="label" style={{ color: colors.info, fontSize: 12 }}>
            This Week
          </Typography>
        </View>
      </View>

      <LineChart
        data={{
          labels: chartLabels,
          datasets: [
            {
              data: chartData,
              color: (opacity = 1) => alpha(colors.ink, opacity),
              strokeWidth: 2,
            },
          ],
        }}
        width={screenWidth - 64}
        height={180}
        yAxisLabel="Rs."
        yAxisSuffix=""
        chartConfig={{
          backgroundColor: colors.white,
          backgroundGradientFrom: colors.white,
          backgroundGradientTo: colors.white,
          decimalPlaces: 0,
          color: (opacity = 1) => alpha(colors.ink, opacity),
          labelColor: (opacity = 1) => alpha(colors.inkSoft, opacity),
          style: {
            borderRadius: 16,
          },
          propsForDots: {
            r: "4",
            strokeWidth: "2",
            stroke: colors.ink,
          },
          propsForBackgroundLines: {
            strokeDasharray: "",
            stroke: colors.canvasSunk,
            strokeWidth: 1,
          },
        }}
        bezier
        style={{
          marginVertical: 8,
          borderRadius: 16,
          marginLeft: -16,
        }}
        withInnerLines={true}
        withOuterLines={false}
        withVerticalLines={false}
        withHorizontalLines={true}
        withVerticalLabels={true}
        withHorizontalLabels={true}
        fromZero={true}
      />
    </View>
  );
};
