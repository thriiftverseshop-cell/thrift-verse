import CashIcon from "@/components/icons/CashIcon";
import CheckMarkCircleIcon from "@/components/icons/CheckMarkCircleIcon";
import ClockIcon from "@/components/icons/ClockIcon";
import { Typography } from "@/components/ui/Typography";
import { formatAmount } from "@/lib/format-currency";
import React from "react";
import { View } from "react-native";
import { RevenueStatCard } from "./RevenueStatCard";
import { colors } from "@/constants/tokens";

interface RevenueOverviewProps {
  pendingAmount: number;
  confirmedAmount: number;
  withdrawnAmount: number;
  currencySymbol?: string;
}

export const RevenueOverview: React.FC<RevenueOverviewProps> = ({
  pendingAmount,
  confirmedAmount,
  withdrawnAmount,
  currencySymbol = "Rs. ",
}) => {
  return (
    <View className="px-5 mt-6">
      <Typography
        variation="h5"
        style={{ fontSize: 16, color: colors.ink, marginBottom: 12 }}
      >
        Revenue Overview
      </Typography>
      <View className="flex-row" style={{ gap: 12 }}>
        <RevenueStatCard
          label="Pending"
          amount={formatAmount(pendingAmount, currencySymbol)}
          icon={<ClockIcon width={20} height={20} color={colors.warning} />}
          bgColor={colors.warningSurface}
          borderColor={colors.warningBorder}
          labelColor={colors.warningDeep}
        />
        <RevenueStatCard
          label="Confirmed"
          amount={formatAmount(confirmedAmount, currencySymbol)}
          icon={<CheckMarkCircleIcon width={20} height={20} color={colors.success} />}
          bgColor={colors.successSurface}
          borderColor={colors.successBorder}
          labelColor={colors.successDeep}
        />
        <RevenueStatCard
          label="Withdrawn"
          amount={formatAmount(withdrawnAmount, currencySymbol)}
          icon={<CashIcon width={20} height={20} color={colors.inkSoft} />}
          bgColor={colors.canvas}
          borderColor={colors.line}
          labelColor={colors.inkSoft}
        />
      </View>
    </View>
  );
};
