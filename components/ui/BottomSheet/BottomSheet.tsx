import { Typography } from "@/components/ui/Typography";
import React from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Optional heading shown at the top of the sheet. */
  title?: string;
  /** Optional supporting line under the title. */
  subtitle?: string;
  /** Optional icon rendered in a tinted square beside the title. */
  icon?: React.ReactNode;
  children: React.ReactNode;
  /** Cap the sheet height as a fraction of the screen (0–1). Default 0.9. */
  maxHeightRatio?: number;
  /** Action on the right of the title row (e.g. "Reset"). */
  headerRight?: React.ReactNode;
  /** Pinned below the scrolling content (e.g. an apply button). */
  footer?: React.ReactNode;
}

/**
 * Reusable bottom sheet — slides up from the bottom with a dark backdrop,
 * a grab handle and an optional titled header. Content scrolls when it
 * overflows. Follows the app's sheet pattern (see DataSummarySheet / Select).
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  icon,
  children,
  maxHeightRatio = 0.9,
  headerRight,
  footer,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end">
        <Pressable className="flex-1 bg-ink/40" onPress={onClose} />
        <View
          className="bg-white rounded-t-sheet px-5 pt-3"
          style={{
            paddingBottom: Math.max(insets.bottom, 24),
            maxHeight: `${Math.round(maxHeightRatio * 100)}%`,
          }}
        >
          <View className="w-10 h-1 rounded-full bg-line-strong self-center mb-4" />

          {(title || icon) && (
            <View className="flex-row items-center gap-3 mb-4">
              {icon && (
                <View
                  className="w-10 h-10 rounded-xl items-center justify-center"
                  style={{ backgroundColor: alpha(colors.ink, 0.06) }}
                >
                  {icon}
                </View>
              )}
              <View className="flex-1">
                {title && (
                  <Typography variation="h3" className="text-ink">
                    {title}
                  </Typography>
                )}
                {subtitle && (
                  <Typography variation="body-sm" className="text-ink-faint">
                    {subtitle}
                  </Typography>
                )}
              </View>
              {headerRight}
            </View>
          )}

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 8 }}
          >
            {children}
          </ScrollView>
          {footer ? <View className="pt-3">{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}
