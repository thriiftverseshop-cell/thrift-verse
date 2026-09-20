import { Typography } from "@/components/ui/Typography";
import React from "react";
import { View } from "react-native";
import { MailIcon } from "@/components/icons";
import { colors } from "@/constants/tokens";

export function FounderEmailCTA() {
  return (
    <View className="mx-4 items-center gap-2">
      <View className="w-16 h-16 bg-brand-tan/10 rounded-full items-center justify-center">
        <MailIcon width={32} height={32} color={colors.amber} />
      </View>
      <Typography variation="body-sm" className="text-slate-600">
        Check your email for the verification code.
      </Typography>
    </View>
  );
}
