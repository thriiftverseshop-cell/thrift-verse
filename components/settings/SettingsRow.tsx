import { ChevronRightIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { renderSFSymbolIcon } from "@/lib/icon-mapper";
import React from "react";
import { Pressable, View } from "react-native";
import { colors } from "@/constants/tokens";

interface SettingsRowProps {
  icon: string;
  label: string;
  onPress?: () => void;
  showChevron?: boolean;
  rightContent?: React.ReactNode;
  destructive?: boolean;
}

export function SettingsRow({
  icon,
  label,
  onPress,
  showChevron = true,
  rightContent,
  destructive = false,
}: SettingsRowProps) {
  const iconColor = destructive ? colors.error : colors.ink;
  const iconOpacity = destructive ? 1 : 0.55;

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center justify-between px-4 py-3.5 active:bg-brand-espresso/5"
    >
      <View className="flex-row items-center gap-4 flex-1">
        <View style={{ opacity: iconOpacity }}>
          {renderSFSymbolIcon(icon, { size: 20, color: iconColor })}
        </View>
        <Typography
          variation="body"
          className={
            destructive
              ? "text-red-600 font-sans-semibold"
              : "text-brand-espresso font-sans-semibold"
          }
        >
          {label}
        </Typography>
      </View>

      {rightContent ? (
        rightContent
      ) : showChevron ? (
        <ChevronRightIcon width={16} height={16} color={colors.ink} style={{ opacity: 0.3 }} />
      ) : null}
    </Pressable>
  );
}
