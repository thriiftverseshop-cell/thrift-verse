import XIcon from "@/components/icons/XIcon";
import { BlurView } from "expo-blur";
import React from "react";
import {
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

interface BlurModalProps {
  visible: boolean;
  onDismiss: () => void;
  children: React.ReactNode;
  /** Show close button in top-right corner. Defaults to true. */
  showCloseButton?: boolean;
  /** Tapping the backdrop calls onDismiss. Defaults to true. */
  dismissOnBackdrop?: boolean;
}

export function BlurModal({
  visible,
  onDismiss,
  children,
  showCloseButton = true,
  dismissOnBackdrop = true,
}: BlurModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <StatusBar
        barStyle="light-content"
        backgroundColor={alpha(colors.ink, 0.7)}
        translucent
      />
      {/* accessible={false} so screen readers still reach the card inside. */}
      <Pressable
        className="flex-1"
        onPress={dismissOnBackdrop ? onDismiss : undefined}
        accessible={false}
      >
        {/* Backdrop layers. BlurView is not a NativeWind-registered component,
            so it takes `style` — a className on it is silently dropped, which
            left the blur sized to the card and the card pinned to the top. */}
        <BlurView
          intensity={20}
          tint="dark"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: alpha(colors.ink, 0.6) },
          ]}
          pointerEvents="none"
        />

        <SafeAreaView className="flex-1" pointerEvents="box-none">
          {/* box-none: taps outside the card fall through to the backdrop.
              Being a Pressable, it still claims taps on the card's own
              non-touchable parts (text, backgrounds) so they don't bubble up
              and dismiss. */}
          <Pressable
            className="flex-1 items-center justify-center px-6"
            pointerEvents="box-none"
            onPress={() => {}}
            accessible={false}
          >
            {children}
          </Pressable>
        </SafeAreaView>

        {showCloseButton && (
          <View
            className="absolute top-0 right-0"
            style={{
              paddingTop: Math.max(insets.top, 8),
              paddingRight: 16,
            }}
            pointerEvents="box-none"
          >
            <TouchableOpacity
              onPress={onDismiss}
              activeOpacity={0.8}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel="Close modal"
              className="w-10 h-10 rounded-full items-center justify-center"
              style={{ backgroundColor: colors.white }}
            >
              <XIcon width={20} height={20} />
            </TouchableOpacity>
          </View>
        )}
      </Pressable>
    </Modal>
  );
}
