import { ScreenHeader } from "@/components/navigation/ScreenHeader";
import Typography from "@/components/ui/Typography";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { BookFillIcon, PencilIcon } from "@/components/icons";
import { colors } from "@/constants/tokens";

interface OrderDetailHeaderProps {
  orderCode: string;
  isEditable: boolean;
  isSeller: boolean;
  onEdit: () => void;
  onGuide: () => void;
}

export function OrderDetailHeader({
  orderCode, isEditable, isSeller, onEdit, onGuide,
}: OrderDetailHeaderProps) {
  return (
    <ScreenHeader
      title="Order Details"
      showBackButton
      rightComponent={
        isSeller ? (
          <View className="flex-row items-center gap-2">
            {isEditable && (
              <TouchableOpacity
                onPress={onEdit}
                activeOpacity={0.7}
                className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-blue-50"
              >
                <PencilIcon width={14} height={14} color={colors.info} />
                <Typography variation="body-sm" style={{ color: colors.info }}>Edit</Typography>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={onGuide}
              activeOpacity={0.7}
              className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-brand-espresso/5"
            >
              <BookFillIcon width={14} height={14} color={colors.ink} />
              <Typography variation="body-sm" className="text-brand-espresso">Guide</Typography>
            </TouchableOpacity>
          </View>
        ) : undefined
      }
    />
  );
}
