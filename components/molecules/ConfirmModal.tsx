import { Typography } from "@/components/ui/Typography";

import { BlurModal } from "@/components/ui/BlurModal";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  TouchableOpacity,
  View,
} from "react-native";
import { colors } from "@/constants/tokens";

type ConfirmModalVariant = "default" | "danger" | "success" | "warning";

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: ConfirmModalVariant;
  loading?: boolean;
  icon?: string;
}

const variantConfig = {
  default: {
    iconBg: colors.ink,
    iconColor: colors.white,
    confirmBg: colors.ink,
    confirmText: colors.white,
    defaultIcon: "questionmark.circle",
  },
  danger: {
    iconBg: colors.errorFill,
    iconColor: colors.error,
    confirmBg: colors.error,
    confirmText: colors.white,
    defaultIcon: "exclamationmark.triangle",
  },
  success: {
    iconBg: colors.successFill,
    iconColor: colors.success,
    confirmBg: colors.success,
    confirmText: colors.white,
    defaultIcon: "checkmark.circle",
  },
  warning: {
    iconBg: colors.warningFill,
    iconColor: colors.warning,
    confirmBg: colors.warning,
    confirmText: colors.white,
    defaultIcon: "exclamationmark.circle",
  },
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  visible,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
  variant = "default",
  loading = false,
  icon,
}) => {
  const config = variantConfig[variant];
  const displayIcon = icon || config.defaultIcon;

  return (
    <BlurModal visible={visible} onDismiss={onCancel}>
      <Pressable
        className="bg-white rounded-3xl w-full max-w-sm overflow-hidden"
        onPress={(e) => e.stopPropagation()}
      >
        <View className="p-6">
          {/* Icon */}
          <View className="items-center mb-4">
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: config.iconBg,
                justifyContent: "center",
                alignItems: "center",
              }}
            ></View>
          </View>

          {/* Title */}
          <Typography variation="h2"
            className="text-center mb-2"
            style={{ fontSize: 20 }}
          >
            {title}
          </Typography>

          {/* Message */}
          <Typography variation="body"
            className="text-center mb-6"
            style={{ color: colors.inkSoft, lineHeight: 22 }}
          >
            {message}
          </Typography>

          {/* Action Buttons */}
          <View style={{ gap: 12 }}>
            {/* Confirm Button */}
            <TouchableOpacity
              onPress={onConfirm}
              disabled={loading}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: config.confirmBg,
                paddingVertical: 14,
                borderRadius: 12,
                opacity: loading ? 0.7 : 1,
              }}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator size="small" color={config.confirmText} />
              ) : (
                <Typography variation="label" style={{ color: config.confirmText }}>
                  {confirmText}
                </Typography>
              )}
            </TouchableOpacity>

            {/* Cancel Button */}
            <TouchableOpacity
              onPress={onCancel}
              disabled={loading}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.canvasSunk,
                paddingVertical: 14,
                borderRadius: 12,
              }}
              activeOpacity={0.8}
            >
              <Typography variation="label" style={{ color: colors.ink }}>
                {cancelText}
              </Typography>
            </TouchableOpacity>
          </View>
        </View>
      </Pressable>
    </BlurModal>
  );
};
