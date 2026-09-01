import { BackIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { renderSFSymbolIcon } from "@/lib/icon-mapper";
import { useRouter } from "expo-router";
import React from "react";
import { StatusBar, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

interface CustomHeaderProps {
  title: string;
  showBackButton?: boolean;
  backRoute?: string;
  rightIcon?: {
    name: string;
    onPress: () => void;
  };
  rightAction?: {
    label: string;
    icon?: string;
    onPress: () => void;
    color?: string;
  };
  /** Custom right component — takes priority over rightAction/rightIcon */
  rightComponent?: React.ReactNode;
}

export function CustomHeader({
  title,
  showBackButton = false,
  backRoute,
  rightIcon,
  rightAction,
  rightComponent,
}: CustomHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (backRoute) {
      router.push(backRoute as any);
    } else {
      router.back();
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.white }}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.white} />
      <View className="px-4 pb-4 border-b border-canvas-sunk bg-white">
        <View className="flex-row items-center justify-between">
          {/* Left Section - Back Button + Title (left-aligned) or just Back Button (centered) */}
          <View className="flex-row items-center flex-1">
            {showBackButton && (
              <TouchableOpacity
                onPress={handleBack}
                className="w-10 h-10 justify-center items-start"
                activeOpacity={0.7}
              >
                <BackIcon width={22} height={22} color={colors.ink} />
              </TouchableOpacity>
            )}
            <Typography variation="h5" style={{ fontSize: 18 }}>
              {title}
            </Typography>
          </View>

          {/* Right Section - Custom Component, Text Action, Icon, or Empty Space */}
          <View className="flex-1 items-end">
            {rightComponent ? (
              rightComponent
            ) : rightAction ? (
              <TouchableOpacity
                onPress={rightAction.onPress}
                className="flex-row items-center px-3 py-1.5 rounded-full"
                style={{
                  backgroundColor: rightAction.color
                    ? `${rightAction.color}15`
                    : alpha(colors.ink, 0.08),
                }}
                activeOpacity={0.7}
              >
                {rightAction.icon && (
                  <View style={{ marginRight: 4 }}>
                    {renderSFSymbolIcon(rightAction.icon, {
                      size: 14,
                      color: rightAction.color || colors.ink,
                    })}
                  </View>
                )}
                <Typography variation="body-sm"
                  style={{
                    fontSize: 13,
                    color: rightAction.color || colors.ink,
                  }}
                >
                  {rightAction.label}
                </Typography>
              </TouchableOpacity>
            ) : rightIcon ? (
              <TouchableOpacity
                onPress={rightIcon.onPress}
                className="w-10 h-10 justify-center items-end"
                activeOpacity={0.7}
              >
                {renderSFSymbolIcon(rightIcon.name, {
                  size: 24,
                  color: colors.ink,
                })}
              </TouchableOpacity>
            ) : (
              <View className="w-10" />
            )}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
