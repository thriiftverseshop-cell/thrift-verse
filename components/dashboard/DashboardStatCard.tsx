import { Typography } from "@/components/ui/Typography";

import { renderSFSymbolIcon } from "@/lib/icon-mapper";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface DashboardStatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  onPress?: () => void;
}

export const DashboardStatCard: React.FC<DashboardStatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconColor,
  iconBgColor,
  trend,
  onPress,
}) => {
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      className="bg-white rounded-2xl p-4"
      style={{
        shadowColor: colors.ink,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <View className="flex-row items-start justify-between mb-3">
        <View
          className="w-10 h-10 rounded-xl items-center justify-center"
          style={{ backgroundColor: iconBgColor }}
        >
          {renderSFSymbolIcon(icon, { size: 20, color: iconColor })}
        </View>
        {trend && (
          <View
            className="flex-row items-center px-2 py-1 rounded-full"
            style={{
              backgroundColor: trend.isPositive
                ? alpha(colors.success, 0.1)
                : alpha(colors.error, 0.1),
            }}
          >
            {renderSFSymbolIcon(
              trend.isPositive ? "arrow.up.right" : "arrow.down.right",
              {
                size: 10,
                color: trend.isPositive ? colors.success : colors.error,
              },
            )}
            <Typography variation="body-sm"
              style={{
                color: trend.isPositive ? colors.success : colors.error,
                fontSize: 11,
                marginLeft: 2,
              }}
            >
              {trend.value}%
            </Typography>
          </View>
        )}
      </View>

      <Typography variation="h2" style={{ fontSize: 24, marginBottom: 2 }}>
        {value}
      </Typography>
      <View className="flex-row items-end space-x-2">
        <Typography variation="body-sm" style={{ color: colors.inkSoft, fontSize: 13 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variation="label"
            style={{ color: colors.inkFaint, fontSize: 11, marginTop: 4 }}
          >
            {subtitle}
          </Typography>
        )}
      </View>
    </Container>
  );
};
