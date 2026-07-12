import { Typography } from "@/components/ui/Typography/Typography";
import React from "react";
import { TouchableOpacity, View } from "react-native";

interface SellerTypeCardProps {
  isSelected: boolean;
  onPress: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}

/**
 * Selectable option row for the "How will you use Thriftverse?" step. Styled as
 * a form control (radio group) rather than a marketing card: a leading icon, a
 * title + description, and a radio indicator that fills when the row is picked.
 */
export const SellerTypeCard: React.FC<SellerTypeCardProps> = ({
  isSelected,
  onPress,
  icon,
  title,
  description,
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected }}
      className={`flex-row items-center rounded-2xl px-4 py-4 ${
        isSelected
          ? "bg-brand-tan/10 border-2 border-brand-tan"
          : "bg-white border border-slate-200"
      }`}
    >
      {/* Leading icon */}
      <View
        className={`items-center justify-center rounded-xl w-12 h-12 mr-4 ${
          isSelected ? "bg-brand-tan/20" : "bg-slate-100"
        }`}
      >
        {icon}
      </View>

      {/* Title + description */}
      <View className="flex-1 pr-3">
        <Typography variation="label" className="font-sans-bold text-slate-900">
          {title}
        </Typography>
        <Typography variation="body-sm" className="text-slate-500 mt-0.5">
          {description}
        </Typography>
      </View>

      {/* Radio indicator */}
      <View
        className={`items-center justify-center rounded-full w-6 h-6 border-2 ${
          isSelected ? "border-brand-tan" : "border-slate-300"
        }`}
      >
        {isSelected && <View className="w-3 h-3 rounded-full bg-brand-tan" />}
      </View>
    </TouchableOpacity>
  );
};
