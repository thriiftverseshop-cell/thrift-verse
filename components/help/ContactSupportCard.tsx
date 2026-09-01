import { Typography } from "@/components/ui/Typography";
import React, { ReactNode } from "react";
import { TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface ContactOption {
  label: string;
  icon: ReactNode;
  onPress: () => void;
}

interface ContactSupportCardProps {
  title: string;
  description: string;
  primaryOption: ContactOption;
  secondaryOptions: ContactOption[];
}

export function ContactSupportCard({
  title,
  description,
  primaryOption,
  secondaryOptions,
}: ContactSupportCardProps) {
  return (
    <View className="px-4 py-4">
      <View
        className="bg-brand-espresso rounded-3xl p-6 overflow-hidden"
        style={{
          shadowColor: colors.ink,
          shadowOpacity: 0.25,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        }}
      >
        {/* Decorative glow */}
        <View
          className="absolute top-0 right-0 w-40 h-40 rounded-full"
          style={{
            backgroundColor: alpha(colors.amber, 0.15),
            transform: [{ translateX: 48 }, { translateY: -48 }],
          }}
        />

        <View className="gap-2 mb-6">
          <Typography variation="h3" className="text-white font-sans-bold">
            {title}
          </Typography>
          <Typography
            variation="body-sm"
            style={{ color: alpha(colors.white, 0.75) }}
          >
            {description}
          </Typography>
        </View>

        <View className="gap-3">
          {/* Primary action – tan filled */}
          <TouchableOpacity
            onPress={primaryOption.onPress}
            activeOpacity={0.85}
            className="flex-row items-center justify-center gap-2 rounded-2xl py-4"
            style={{ backgroundColor: colors.amber }}
          >
            {primaryOption.icon}
            <Typography
              variation="button"
              className="text-brand-espresso font-sans-bold"
            >
              {primaryOption.label}
            </Typography>
          </TouchableOpacity>

          {/* Secondary actions – white/10 */}
          <View className="flex-row gap-3">
            {secondaryOptions.map((option, index) => (
              <TouchableOpacity
                key={index}
                onPress={option.onPress}
                activeOpacity={0.75}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-4"
                style={{ backgroundColor: alpha(colors.white, 0.12) }}
              >
                {option.icon}
                <Typography
                  variation="button"
                  style={{ color: colors.white }}
                  className="font-sans-semibold"
                >
                  {option.label}
                </Typography>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}
